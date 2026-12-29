import bcrypt from "bcrypt"
import { Router } from "express"
import { z } from "zod"
import { badRequest, forbidden } from "../../lib/errors.js"
import { done, send } from "../../lib/http.js"
import prisma from "../../lib/prisma.js"
import { removeFiles, saveImage } from "../../lib/storage.js"
import { formatLocal } from "../../lib/time.js"
import { clearSessionCookie, setSessionCookie, signSession } from "../../lib/tokens.js"
import { requireRole, requireUser, sessionUser } from "../../middleware/auth.js"
import { codeLimit, loginLimit, sendCodeLimit } from "../../middleware/limits.js"
import { oneImage } from "../../middleware/upload.js"
import { validate } from "../../middleware/validate.js"
import { signOutEverywhere } from "../../realtime/socket.js"
import { notify } from "../../services/notify.js"
import { presentMe } from "../auth/auth.routes.js"
import { contactOnly, locale, password, username, verify } from "../auth/auth.schemas.js"
import { changeContact, hashPassword, requestContactChange } from "../auth/auth.service.js"
import { checkDeputy, closeAccount, openReports } from "../users/users.service.js"

const router = Router()
router.use(requireUser)

const update = (id, data) => prisma.user.update({ where: { id }, data, select: sessionUser })

const profile = z.object({ username, locale, regionId: z.uuid().nullable() }).partial()

router.patch("/", validate({ body: profile }), async (req, res) => {
  // Staff work where an administrator put them. Residents choose the area they want to hear about.
  if (req.input.body.regionId !== undefined && req.user.role !== "CITIZEN") throw forbidden("An administrator chooses your area")
  send(res, await presentMe(await update(req.user.id, req.input.body)))
})

router.post("/contact", sendCodeLimit, validate({ body: contactOnly }), async (req, res) => {
  await requestContactChange(req.user, req.input.body)
  done(res)
})

router.post("/contact/verify", codeLimit, validate({ body: verify }), async (req, res) => {
  await changeContact(req.user, req.input.body)
  send(res, await presentMe(req.user))
})

const away = z
  .object({ from: z.coerce.date().default(() => new Date()), until: z.coerce.date().nullable().default(null), deputyId: z.uuid().nullable().default(null) })
  .refine(({ from, until }) => !until || (until > from && until > new Date()), { message: "Choose a day that is still to come", path: ["until"] })

router.put("/away", requireRole("WORKER", "OFFICER", "ADMIN"), validate({ body: away }), async (req, res) => {
  const { from, until, deputyId } = req.input.body
  await checkDeputy(req.user.id, deputyId)
  await update(req.user.id, { awayFrom: from, awayUntil: until, deputyId })
  const time = `${from <= new Date() ? "Starting now" : `From ${formatLocal(from)}`}${until ? ` until ${formatLocal(until)}` : ""}`
  if (req.user.role === "WORKER") {
    const jobs = await prisma.report.groupBy({ by: ["assignedToId"], where: { ...openReports, assignedToWorkerId: req.user.id }, _count: true })
    for (const { assignedToId, _count } of jobs) {
      await notify(assignedToId, {
        type: "SYSTEM_ALERT",
        title: `${req.user.username} is away`,
        message: `${time}. They still have ${_count === 1 ? "1 open job" : `${_count} open jobs`} from you.`,
        from: req.user,
      })
    }
  }
  if (deputyId) {
    await notify(deputyId, {
      type: "SYSTEM_ALERT",
      title: `You stand in for ${req.user.username}`,
      message: `${time}. Their reports show up in your list.`,
      from: req.user,
    })
  }
  send(res, await presentMe(req.user))
})

router.delete("/away", async (req, res) => {
  await update(req.user.id, { awayFrom: null, awayUntil: null, deputyId: null })
  send(res, await presentMe(req.user))
})

router.post("/avatar", oneImage("avatar"), async (req, res) => {
  if (!req.file) throw badRequest("Choose a photo first")
  const profilePicture = await saveImage(req.file, "avatars", 400)
  const user = await update(req.user.id, { profilePicture })
  removeFiles([req.user.profilePicture])
  send(res, await presentMe(user))
})

const checkPassword = async (userId, given) => {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { password: true } })
  if (user.password && !(await bcrypt.compare(given ?? "", user.password))) {
    throw badRequest("Your current password is not right", "BAD_PASSWORD", { fields: { currentPassword: "Not right" } })
  }
}

router.put(
  "/password",
  loginLimit,
  validate({ body: z.object({ currentPassword: z.string().optional(), password }) }),
  async (req, res) => {
    await checkPassword(req.user.id, req.input.body.currentPassword)
    const user = await update(req.user.id, {
      password: await hashPassword(req.input.body.password),
      tokenVersion: { increment: 1 },
    })
    signOutEverywhere(user.id)
    const token = signSession(user)
    if (req.get("x-negari-client") === "mobile") return send(res, { token })
    setSessionCookie(res, token)
    done(res)
  }
)

router.delete("/", validate({ body: z.object({ currentPassword: z.string().optional() }) }), async (req, res) => {
  await checkPassword(req.user.id, req.input.body.currentPassword)
  await closeAccount(await prisma.user.findUnique({ where: { id: req.user.id } }), req.user)
  clearSessionCookie(res)
  done(res)
})

const device = z.object({
  token: z.string().regex(/^Expo(nent)?PushToken\[.+\]$/, "This device can't get push messages"),
  platform: z.enum(["android", "ios"]),
})

router.post("/devices", validate({ body: device }), async (req, res) => {
  const { token, platform } = req.input.body
  const data = { userId: req.user.id, platform }
  await prisma.deviceToken.upsert({ where: { token }, create: { token, ...data }, update: data })
  done(res)
})

router.delete("/devices", validate({ body: device.pick({ token: true }) }), async (req, res) => {
  await prisma.deviceToken.deleteMany({ where: { token: req.input.body.token, userId: req.user.id } })
  done(res)
})

export default router

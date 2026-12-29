import bcrypt from "bcrypt"
import { Router } from "express"
import { z } from "zod"
import { badRequest } from "../../lib/errors.js"
import { done, send } from "../../lib/http.js"
import prisma from "../../lib/prisma.js"
import { removeFiles, saveImage } from "../../lib/storage.js"
import { clearSessionCookie, setSessionCookie, signSession } from "../../lib/tokens.js"
import { requireUser, sessionUser } from "../../middleware/auth.js"
import { loginLimit } from "../../middleware/limits.js"
import { oneImage } from "../../middleware/upload.js"
import { validate } from "../../middleware/validate.js"
import { signOutEverywhere } from "../../realtime/socket.js"
import { presentMe } from "../auth/auth.routes.js"
import { locale, password, username } from "../auth/auth.schemas.js"
import { hashPassword } from "../auth/auth.service.js"
import { closeAccount } from "../users/users.service.js"

const router = Router()
router.use(requireUser)

const update = (id, data) => prisma.user.update({ where: { id }, data, select: sessionUser })

router.patch("/", validate({ body: z.object({ username: username.optional(), locale: locale.optional() }) }), async (req, res) =>
  send(res, await presentMe(await update(req.user.id, req.input.body)))
)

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
  await closeAccount(req.user, req.user)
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

import { Router } from "express"
import { z } from "zod"
import { badRequest } from "../../lib/errors.js"
import { created, done, id, send } from "../../lib/http.js"
import prisma from "../../lib/prisma.js"
import { requirePermission, requireUser } from "../../middleware/auth.js"
import { validate } from "../../middleware/validate.js"
import { record } from "../../services/activity.js"
import { isAway, isOnShift } from "../../services/people.js"
import { person } from "../users/users.service.js"

const router = Router()
router.use(requireUser)

const minute = z.number().int().min(0).max(1439)
const body = z
  .object({
    userId: z.uuid("Choose a person"),
    regionId: z.uuid().nullable().default(null),
    days: z.array(z.number().int().min(0).max(6)).min(1, "Choose at least one day").transform((days) => [...new Set(days)].sort()),
    startsAt: minute,
    endsAt: minute,
  })
  .refine(({ startsAt, endsAt }) => startsAt !== endsAt, { message: "The end must differ from the start", path: ["endsAt"] })

const include = {
  user: { select: { ...person, phone: true, awayFrom: true, awayUntil: true } },
  region: { select: { id: true, name: true } },
}

const present = ({ userId: _user, regionId: _region, user: { awayFrom, awayUntil, phone, ...user }, ...shift }) => {
  const away = isAway({ awayFrom, awayUntil })
  return { ...shift, user: { ...user, hasPhone: Boolean(phone), isAway: away }, isNow: !away && isOnShift(shift) }
}

const check = async ({ userId }) => {
  const user = await prisma.user.findFirst({ where: { id: userId, role: { in: ["OFFICER", "ADMIN"] }, isActive: true, deletedAt: null } })
  if (!user) throw badRequest("Only officers and administrators can be on call")
  return user
}

const log = (req, user, what) => record(req.user, "ROTA_CHANGED", { type: "USER", id: user.id, label: user.username }, `${what} on call time for ${user.username}`)

router.get("/", requirePermission("canViewReports"), async (_req, res) => {
  const rows = await prisma.shift.findMany({ include, orderBy: [{ startsAt: "asc" }] })
  send(res, rows.map(present))
})

router.use(requirePermission("canManageSettings"))

router.post("/", validate({ body }), async (req, res) => {
  const user = await check(req.input.body)
  const shift = await prisma.shift.create({ data: req.input.body, include })
  await log(req, user, "Added")
  created(res, present(shift))
})

router.put("/:id", validate({ params: id, body }), async (req, res) => {
  const user = await check(req.input.body)
  const shift = await prisma.shift.update({ where: { id: req.input.params.id }, data: req.input.body, include })
  await log(req, user, "Changed")
  send(res, present(shift))
})

router.delete("/:id", validate({ params: id }), async (req, res) => {
  const { user } = await prisma.shift.delete({ where: { id: req.input.params.id }, include: { user: true } })
  await log(req, user, "Removed")
  done(res)
})

export default router

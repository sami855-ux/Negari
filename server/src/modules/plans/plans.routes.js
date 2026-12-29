import { Router } from "express"
import { z } from "zod"
import { badRequest, conflict, forbidden, notFound } from "../../lib/errors.js"
import { created, id, pageMeta, pageQuery, send, toPage } from "../../lib/http.js"
import prisma from "../../lib/prisma.js"
import { requirePermission, requireUser } from "../../middleware/auth.js"
import { validate } from "../../middleware/validate.js"
import { record } from "../../services/activity.js"
import { point } from "../reports/reports.schemas.js"
import { cancelPlan, changePlan, createPlan, include, present, upcoming } from "./plans.service.js"

const router = Router()
router.use(requireUser)

const fields = point.extend({
  title: z.string().trim().min(4, "Say what is planned").max(120),
  description: z.string().trim().max(1000).nullish(),
  categoryId: z.uuid().nullish(),
  startsAt: z.coerce.date("Choose when it starts"),
  endsAt: z.coerce.date("Choose when it ends"),
  radius: z.coerce.number().int().min(50).max(5000).default(300),
  place: z.string().trim().max(160).nullish(),
})
const checkTimes = ({ startsAt, endsAt }) => {
  if (endsAt <= startsAt) throw badRequest("The end must come after the start", "BAD_TIMES", { fields: { endsAt: "Must be after the start" } })
  if (endsAt < new Date()) throw badRequest("Choose a time that is still to come", "BAD_TIMES", { fields: { endsAt: "Is already over" } })
}

const query = pageQuery.extend({ state: z.enum(["upcoming", "past"]).default("upcoming") })

router.get("/", validate({ query }), async (req, res) => {
  const { state, ...page } = req.input.query
  const now = new Date()
  const where = state === "upcoming" ? upcoming() : { OR: [{ endsAt: { lte: now } }, { cancelledAt: { not: null } }] }
  const [rows, total] = await Promise.all([
    prisma.plannedWork.findMany({ where, include, orderBy: { startsAt: state === "upcoming" ? "asc" : "desc" }, ...toPage(page) }),
    prisma.plannedWork.count({ where }),
  ])
  send(res, rows.map(present), pageMeta(page, total))
})

router.get("/:id", validate({ params: id }), async (req, res) => {
  const plan = await prisma.plannedWork.findUnique({ where: { id: req.input.params.id }, include })
  if (!plan) throw notFound("This planned work")
  send(res, present(plan))
})

router.use(requirePermission("canPlanWork"))

const log = (req, plan, what) => record(req.user, "PLAN_CHANGED", { type: "PLAN", id: plan.id, label: plan.title }, `${what} "${plan.title}"`)

router.post("/", validate({ body: fields }), async (req, res) => {
  checkTimes(req.input.body)
  const plan = await createPlan(req.input.body, req.user)
  await log(req, plan, "Planned")
  created(res, plan)
})

const findOpen = async (req) => {
  const plan = await prisma.plannedWork.findUnique({ where: { id: req.input.params.id } })
  if (!plan) throw notFound("This planned work")
  if (plan.cancelledAt || plan.endsAt < new Date()) throw conflict("This work is already over", "STEP_CLOSED")
  const isOwn = plan.createdById === req.user.id || (plan.regionId && plan.regionId === req.user.regionId)
  if (req.user.role !== "ADMIN" && !isOwn) throw forbidden("This work belongs to another area")
  return plan
}

router.patch("/:id", validate({ params: id, body: fields.partial() }), async (req, res) => {
  const before = await findOpen(req)
  const changes = Object.fromEntries(Object.entries(req.input.body).filter(([key]) => key in req.body))
  checkTimes({ ...before, ...changes })
  const plan = await changePlan(before, changes, req.user)
  await log(req, plan, "Changed")
  send(res, plan)
})

router.post("/:id/cancel", validate({ params: id }), async (req, res) => {
  const plan = await cancelPlan(await findOpen(req), req.user)
  await log(req, plan, "Cancelled")
  send(res, plan)
})

export default router

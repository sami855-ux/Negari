import { Router } from "express"
import { z } from "zod"
import { badRequest, conflict } from "../../lib/errors.js"
import { created, done, id, send } from "../../lib/http.js"
import prisma from "../../lib/prisma.js"
import { requirePermission, requireUser } from "../../middleware/auth.js"
import { validate } from "../../middleware/validate.js"
import { record } from "../../services/activity.js"
import { phone } from "../auth/auth.schemas.js"
import { openReports, person } from "../users/users.service.js"

const router = Router()
router.use(requireUser)

const emptyToNull = (value) => (value === "" ? null : value)
const fields = z.object({
  name: z.string().trim().min(2, "Enter a name").max(80),
  kind: z.enum(["INTERNAL", "PARTNER"]),
  email: z.preprocess(emptyToNull, z.email("Enter a valid email address").nullish()),
  phone: z.preprocess(emptyToNull, phone.nullish()),
  leadId: z.uuid().nullish(),
  categoryIds: z.array(z.uuid()).optional(),
  memberIds: z.array(z.uuid()).optional(),
})
const reachable = ({ kind, email, phone }) => kind !== "PARTNER" || email || phone
const NO_WAY = { message: "Add an email or a phone number, so the partner gets the link", path: ["email"] }

const load = async (where) => {
  const rows = await prisma.team.findMany({
    where,
    orderBy: [{ kind: "asc" }, { name: "asc" }],
    include: {
      lead: { select: person },
      members: { where: { deletedAt: null }, select: { ...person, awayFrom: true, awayUntil: true }, orderBy: { username: "asc" } },
      categories: { select: { id: true, name: true, icon: true, color: true }, orderBy: { name: "asc" } },
      _count: { select: { reports: { where: openReports } } },
    },
  })
  return rows.map(({ _count, leadId: _lead, ...team }) => ({ ...team, openReports: _count.reports }))
}

const connect = async (teamId, kind, { memberIds, categoryIds, leadId }) => {
  if (kind === "PARTNER" && (memberIds?.length || leadId)) throw badRequest("A partner has no accounts here. They answer through a private link.")
  const staff = [...(memberIds ?? []), ...(leadId ? [leadId] : [])]
  const known = await prisma.user.count({ where: { id: { in: staff }, role: { in: ["OFFICER", "WORKER", "ADMIN"] }, deletedAt: null } })
  if (known !== new Set(staff).size) throw badRequest("Only officers and workers can be in a team")
  await prisma.$transaction([
    ...(memberIds
      ? [
          prisma.user.updateMany({ where: { teamId, id: { notIn: memberIds } }, data: { teamId: null } }),
          prisma.user.updateMany({ where: { id: { in: memberIds } }, data: { teamId } }),
        ]
      : []),
    ...(categoryIds
      ? [
          prisma.reportCategory.updateMany({ where: { teamId, id: { notIn: categoryIds } }, data: { teamId: null } }),
          prisma.reportCategory.updateMany({ where: { id: { in: categoryIds } }, data: { teamId } }),
        ]
      : []),
  ])
}

const log = (req, team, what) => record(req.user, "TEAM_CHANGED", { type: "TEAM", id: team.id, label: team.name }, `${what} the team ${team.name}`)

router.get("/", requirePermission("canViewReports"), async (_req, res) => send(res, await load()))

router.use(requirePermission("canManageSettings"))

router.post("/", validate({ body: fields.refine(reachable, NO_WAY) }), async (req, res) => {
  const { memberIds, categoryIds, ...data } = req.input.body
  const team = await prisma.team.create({ data })
  await connect(team.id, team.kind, { memberIds, categoryIds, leadId: data.leadId }).catch(async (error) => {
    await prisma.team.delete({ where: { id: team.id } })
    throw error
  })
  await log(req, team, "Added")
  created(res, (await load({ id: team.id }))[0])
})

router.patch("/:id", validate({ params: id, body: fields.omit({ kind: true }).partial() }), async (req, res) => {
  const teamId = req.input.params.id
  const { memberIds, categoryIds, ...data } = req.input.body
  const before = await prisma.team.findUniqueOrThrow({ where: { id: teamId } })
  if (!reachable({ ...before, ...data })) throw badRequest(NO_WAY.message)
  await connect(teamId, before.kind, { memberIds, categoryIds, leadId: data.leadId })
  const team = await prisma.team.update({ where: { id: teamId }, data })
  await log(req, team, "Changed")
  send(res, (await load({ id: teamId }))[0])
})

router.delete("/:id", validate({ params: id }), async (req, res) => {
  const teamId = req.input.params.id
  const waiting = await prisma.report.count({ where: { ...openReports, teamId, partnerToken: { not: null } } })
  if (waiting) throw conflict(`This partner still works on ${waiting === 1 ? "1 report" : `${waiting} reports`}. Hand them over first.`, "HAS_OPEN_WORK")
  const team = await prisma.team.delete({ where: { id: teamId } })
  await log(req, team, "Removed")
  done(res)
})

export default router

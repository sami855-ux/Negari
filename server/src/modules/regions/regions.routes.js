import { Router } from "express"
import { z } from "zod"
import { badRequest } from "../../lib/errors.js"
import { created, done, id, send } from "../../lib/http.js"
import prisma from "../../lib/prisma.js"
import { requirePermission, requireUser } from "../../middleware/auth.js"
import { validate } from "../../middleware/validate.js"
import { record } from "../../services/activity.js"
import { openReports, person } from "../users/users.service.js"

const router = Router()
router.use(requireUser)

const position = z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)])
const polygon = z
  .object({ type: z.literal("Polygon"), coordinates: z.array(z.array(position)).length(1) })
  .refine(({ coordinates: [ring] }) => ring.length >= 4 && String(ring[0]) === String(ring.at(-1)), "Mark at least 3 corners on the map")

const body = z.object({
  name: z.string().trim().min(2, "Enter a name").max(80),
  polygon,
  officerIds: z.array(z.uuid()).default([]),
  budget: z.number().min(0).max(100_000_000_000).nullish(),
})

const setOfficers = async (regionId, officerIds) => {
  const officers = await prisma.user.count({ where: { id: { in: officerIds }, role: "OFFICER", deletedAt: null } })
  if (officers !== new Set(officerIds).size) throw badRequest("Only officers can look after a region")
  await prisma.$transaction([
    prisma.user.updateMany({ where: { regionId, role: "OFFICER", id: { notIn: officerIds } }, data: { regionId: null } }),
    prisma.user.updateMany({ where: { id: { in: officerIds } }, data: { regionId } }),
  ])
}

const load = async (where) => {
  const rows = await prisma.region.findMany({
    where,
    orderBy: { name: "asc" },
    include: {
      users: { where: { role: { in: ["OFFICER", "WORKER"] }, deletedAt: null }, select: person },
      _count: { select: { reports: { where: openReports } } },
    },
  })
  return rows.map(({ _count, users, ...region }) => ({
    ...region,
    budget: region.budget === null ? null : Number(region.budget),
    officers: users.filter(({ role }) => role === "OFFICER"),
    workers: users.filter(({ role }) => role === "WORKER"),
    openReports: _count.reports,
  }))
}

const log = (req, region, what) =>
  record(req.user, "REGION_CHANGED", { type: "REGION", id: region.id, label: region.name }, `${what} the region ${region.name}`)

router.get("/", requirePermission("canViewReports"), async (_req, res) => send(res, await load()))

router.use(requirePermission("canManageSettings"))

router.post("/", validate({ body }), async (req, res) => {
  const { officerIds, ...data } = req.input.body
  const region = await prisma.region.create({ data })
  await setOfficers(region.id, officerIds)
  await log(req, region, "Added")
  created(res, (await load({ id: region.id }))[0])
})

router.patch("/:id", validate({ params: id, body: body.partial() }), async (req, res) => {
  const { officerIds, ...data } = req.input.body
  const region = await prisma.region.update({ where: { id: req.input.params.id }, data })
  if (req.body.officerIds) await setOfficers(region.id, officerIds)
  await log(req, region, "Changed")
  send(res, (await load({ id: region.id }))[0])
})

// Reports keep their officer. Only the link to the area goes.
router.delete("/:id", validate({ params: id }), async (req, res) => {
  const regionId = req.input.params.id
  const [, , region] = await prisma.$transaction([
    prisma.report.updateMany({ where: { regionId }, data: { regionId: null } }),
    prisma.user.updateMany({ where: { regionId }, data: { regionId: null } }),
    prisma.region.delete({ where: { id: regionId } }),
  ])
  await log(req, region, "Removed")
  done(res)
})

export default router

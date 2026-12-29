import { Prisma } from "@prisma/client"
import { Router } from "express"
import { z } from "zod"
import { send } from "../../lib/http.js"
import prisma from "../../lib/prisma.js"
import { requirePermission, requireRole, requireUser } from "../../middleware/auth.js"
import { validate } from "../../middleware/validate.js"
import { scopeFor } from "../reports/reports.access.js"
import { OPEN, person } from "../users/users.service.js"

const router = Router()
router.use(requireUser, requireRole("OFFICER", "ADMIN"), requirePermission("canViewAnalytics"))

const DAY = 86_400_000

const scopeSql = (user) => {
  if (user.role === "ADMIN") return Prisma.sql`TRUE`
  if (!user.regionId) return Prisma.sql`r."assignedToId" = ${user.id}`
  return Prisma.sql`(r."assignedToId" = ${user.id} OR r."regionId" = ${user.regionId})`
}

export const medianHours = async (condition = Prisma.sql`TRUE`) => {
  const [row] = await prisma.$queryRaw`
    SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY EXTRACT(EPOCH FROM (r."resolvedAt" - r."createdAt")) / 3600)::float AS hours
    FROM "Report" r WHERE r."resolvedAt" IS NOT NULL AND r."status" = 'RESOLVED' AND ${condition}`
  return row.hours
}

const counts = (rows, key) => Object.fromEntries(rows.map((row) => [row[key], row._count]))

const range = z.object({ days: z.coerce.number().int().min(7).max(365).default(30) })

router.get("/overview", validate({ query: range }), async (req, res) => {
  const { days } = req.input.query
  const since = new Date(Date.now() - days * DAY)
  const where = scopeFor(req.user)
  const scope = scopeSql(req.user)
  const recent = { AND: [where, { createdAt: { gte: since } }] }
  const before = { AND: [where, { createdAt: { gte: new Date(since - days * DAY), lt: since } }] }

  const [statuses, severities, categories, daily, overdue, waiting, received, receivedBefore, resolved, rating, median] = await Promise.all([
    prisma.report.groupBy({ by: ["status"], where, _count: true }),
    prisma.report.groupBy({ by: ["severity"], where: { AND: [where, { status: { in: OPEN } }] }, _count: true }),
    prisma.$queryRaw`
      SELECT c."id", COALESCE(c."name", 'No category') AS name, COUNT(*)::int AS count,
             COUNT(*) FILTER (WHERE r."status" = 'RESOLVED')::int AS resolved
      FROM "Report" r LEFT JOIN "ReportCategory" c ON c."id" = r."categoryId"
      WHERE ${scope} AND r."createdAt" >= ${since} GROUP BY c."id", c."name" ORDER BY count DESC LIMIT 8`,
    prisma.$queryRaw`
      SELECT to_char(d, 'YYYY-MM-DD') AS day,
        (SELECT COUNT(*)::int FROM "Report" r WHERE ${scope} AND r."createdAt" >= d AND r."createdAt" < d + interval '1 day') AS received,
        (SELECT COUNT(*)::int FROM "Report" r WHERE ${scope} AND r."resolvedAt" >= d AND r."resolvedAt" < d + interval '1 day') AS resolved
      FROM generate_series(date_trunc('day', ${since}::timestamp), date_trunc('day', now()::timestamp), interval '1 day') d ORDER BY d`,
    prisma.report.count({ where: { AND: [where, { status: { in: OPEN }, dueAt: { lt: new Date() } }] } }),
    prisma.report.count({ where: { AND: [where, { status: "VERIFIED", assignedToWorkerId: null }] } }),
    prisma.report.count({ where: recent }),
    prisma.report.count({ where: before }),
    prisma.report.count({ where: { AND: [where, { resolvedAt: { gte: since } }] } }),
    prisma.feedback.aggregate({ where: { report: where }, _avg: { rating: true }, _count: true }),
    medianHours(scope),
  ])

  send(res, {
    days,
    statuses: counts(statuses, "status"),
    severities: counts(severities, "severity"),
    categories,
    daily,
    overdue,
    waitingForWorker: waiting,
    received,
    receivedBefore,
    resolved,
    medianHours: median,
    rating: { average: rating._avg.rating, count: rating._count },
  })
})

router.get("/officers", requireRole("ADMIN"), async (_req, res) => {
  const officers = await prisma.user.findMany({
    where: { role: "OFFICER", deletedAt: null },
    select: { ...person, isActive: true, region: { select: { id: true, name: true } } },
    orderBy: { username: "asc" },
  })
  const rows = await prisma.$queryRaw`
    SELECT r."assignedToId" AS id,
      COUNT(*) FILTER (WHERE r."status" IN ('PENDING','NEEDS_MORE_INFO','VERIFIED','IN_PROGRESS'))::int AS open,
      COUNT(*) FILTER (WHERE r."status" = 'RESOLVED')::int AS resolved,
      COUNT(*) FILTER (WHERE r."status" IN ('PENDING','NEEDS_MORE_INFO','VERIFIED','IN_PROGRESS') AND r."dueAt" < now())::int AS overdue,
      (percentile_cont(0.5) WITHIN GROUP (ORDER BY EXTRACT(EPOCH FROM (r."resolvedAt" - r."createdAt")) / 3600))::float AS "medianHours",
      AVG(f."rating")::float AS rating, COUNT(f."id")::int AS ratings
    FROM "Report" r LEFT JOIN "Feedback" f ON f."reportId" = r."id"
    WHERE r."assignedToId" IS NOT NULL GROUP BY r."assignedToId"`
  const empty = { open: 0, resolved: 0, overdue: 0, medianHours: null, rating: null, ratings: 0 }
  send(res, officers.map((officer) => ({ ...officer, ...empty, ...rows.find(({ id }) => id === officer.id) })))
})

router.get("/regions", requireRole("ADMIN"), async (_req, res) =>
  send(
    res,
    await prisma.$queryRaw`
      SELECT g."id", g."name", COUNT(r."id")::int AS total,
        COUNT(r."id") FILTER (WHERE r."status" = 'RESOLVED')::int AS resolved,
        COUNT(r."id") FILTER (WHERE r."status" IN ('PENDING','NEEDS_MORE_INFO','VERIFIED','IN_PROGRESS'))::int AS open
      FROM "Region" g LEFT JOIN "Report" r ON r."regionId" = g."id" GROUP BY g."id", g."name" ORDER BY total DESC`
  )
)

export default router

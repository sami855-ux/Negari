import { Router } from "express"
import { z } from "zod"
import env from "../../config/env.js"
import { notFound } from "../../lib/errors.js"
import { send } from "../../lib/http.js"
import prisma from "../../lib/prisma.js"
import { validate } from "../../middleware/validate.js"
import { getSettings } from "../../services/settings.js"
import { PUBLIC_STATUSES, codeOf, numberOf } from "../reports/reports.present.js"
import { medianHours } from "../stats/stats.routes.js"

const router = Router()

router.use((_req, res, next) => {
  res.set("cache-control", "public, max-age=60")
  next()
})

/** What the apps offer depends on how this server is set up. */
router.get("/config", async (_req, res) => {
  const { allowAnonymous, reopenDays } = await getSettings()
  send(res, {
    allowAnonymous,
    reopenDays,
    voiceNotes: env.has.voice,
    googleClientId: env.googleClientIds[0] ?? null,
    webUrl: new URL(env.FRONTEND_URL).origin,
  })
})

const visible = { isPublic: { not: false }, status: { in: PUBLIC_STATUSES } }

router.get("/stats", async (_req, res) => {
  const [resolved, open, regions, hours] = await Promise.all([
    prisma.report.count({ where: { status: "RESOLVED" } }),
    prisma.report.count({ where: { status: { in: ["VERIFIED", "IN_PROGRESS"] } } }),
    prisma.region.count(),
    medianHours(),
  ])
  send(res, { resolved, open, regions, medianHours: hours })
})

router.get("/reports", async (_req, res) => {
  const rows = await prisma.report.findMany({
    where: visible,
    select: {
      number: true,
      title: true,
      status: true,
      createdAt: true,
      category: { select: { name: true } },
      location: { select: { latitude: true, longitude: true, city: true, region: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 200,
  })
  // Rounded to about 100 metres, so a pin never points at someone's front door.
  const round = (value) => Math.round(value * 1000) / 1000
  send(
    res,
    rows.map(({ number, location, category, ...row }) => ({
      ...row,
      code: codeOf(number),
      category: category?.name ?? null,
      area: location.region ?? location.city,
      latitude: round(location.latitude),
      longitude: round(location.longitude),
    }))
  )
})

router.get("/track/:code", validate({ params: z.object({ code: z.string().max(20) }) }), async (req, res) => {
  const report = await prisma.report.findUnique({
    where: { number: numberOf(req.input.params.code) },
    include: {
      category: { select: { name: true } },
      location: { select: { city: true, region: true } },
      events: { select: { id: true, type: true, actorRole: true, createdAt: true }, orderBy: { createdAt: "asc" } },
    },
  })
  if (!report) throw notFound("A report with this code")
  const isOpen = report.isPublic !== false && PUBLIC_STATUSES.includes(report.status)
  send(res, {
    code: codeOf(report.number),
    title: isOpen ? report.title : null,
    category: report.category?.name ?? null,
    area: report.location.region ?? report.location.city,
    status: report.status,
    createdAt: report.createdAt,
    resolvedAt: report.resolvedAt,
    trail: report.events.map(({ actorRole, ...event }) => ({ ...event, role: actorRole })),
  })
})

export default router

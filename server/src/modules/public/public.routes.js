import { Router } from "express"
import { z } from "zod"
import env from "../../config/env.js"
import { notFound } from "../../lib/errors.js"
import { send } from "../../lib/http.js"
import prisma from "../../lib/prisma.js"
import { validate } from "../../middleware/validate.js"
import { getSettings } from "../../services/settings.js"
import { telegramName } from "../bots/telegram.js"
import { covers, include, present as presentPlan, upcoming } from "../plans/plans.service.js"
import { STAFF_EVENTS, codeOf, isPublic, numberOf, visible } from "../reports/reports.present.js"
import { point } from "../reports/reports.schemas.js"
import { medianHours } from "../stats/stats.routes.js"

const router = Router()

router.use((_req, res, next) => {
  res.set("cache-control", "public, max-age=60")
  next()
})

/** What the apps offer depends on how this server is set up. */
router.get("/config", async (_req, res) => {
  const { allowAnonymous, reopenDays, emergencyNumbers, proofRadius } = await getSettings()
  send(res, {
    allowAnonymous,
    reopenDays,
    emergencyNumbers,
    proofRadius,
    voiceNotes: env.has.voice,
    phoneNumbers: env.has.sms,
    smsNumber: env.has.sms && env.SMS_WEBHOOK_SECRET ? (env.SMS_NUMBER ?? null) : null,
    telegramBot: telegramName(),
    googleClientId: env.googleClientIds[0] ?? null,
    webUrl: new URL(env.FRONTEND_URL).origin,
  })
})

router.get("/stats", async (_req, res) => {
  const [resolved, open, regions, hours] = await Promise.all([
    prisma.report.count({ where: { status: "RESOLVED", mergedIntoId: null } }),
    prisma.report.count({ where: { status: { in: ["VERIFIED", "IN_PROGRESS"] }, mergedIntoId: null } }),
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

router.get("/regions", async (_req, res) =>
  send(res, await prisma.region.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }))
)

/** With a point, only the work that reaches it. */
router.get("/plans", validate({ query: point.partial() }), async (req, res) => {
  const { latitude, longitude } = req.input.query
  const plans = await prisma.plannedWork.findMany({ where: upcoming(), include, orderBy: { startsAt: "asc" }, take: 200 })
  const isAsked = latitude !== undefined && longitude !== undefined
  send(res, (isAsked ? plans.filter((plan) => covers(plan, { latitude, longitude })) : plans).map(presentPlan))
})

router.get("/track/:code", validate({ params: z.object({ code: z.string().max(20) }) }), async (req, res) => {
  const report = await prisma.report.findUnique({
    where: { number: numberOf(req.input.params.code) },
    include: {
      category: { select: { name: true } },
      location: { select: { city: true, region: true } },
      mergedInto: { select: { number: true } },
      events: {
        where: { type: { notIn: STAFF_EVENTS } },
        select: { id: true, type: true, actorRole: true, createdAt: true },
        orderBy: { createdAt: "asc" },
      },
    },
  })
  if (!report) throw notFound("A report with this code")
  const isOpen = isPublic(report)
  send(res, {
    code: codeOf(report.number),
    title: isOpen ? report.title : null,
    category: report.category?.name ?? null,
    area: report.location.region ?? report.location.city,
    status: report.status,
    hold: report.heldAt && { since: report.heldAt, reason: report.holdReason, until: report.holdUntil },
    joinedTo: report.mergedInto ? codeOf(report.mergedInto.number) : null,
    createdAt: report.createdAt,
    resolvedAt: report.resolvedAt,
    trail: report.events.map(({ actorRole, ...event }) => ({ ...event, role: actorRole })),
  })
})

export default router

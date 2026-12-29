import { Router } from "express"
import env from "../../config/env.js"
import { send } from "../../lib/http.js"
import prisma from "../../lib/prisma.js"
import { requirePermission, requireRole, requireUser } from "../../middleware/auth.js"
import { jobStatus } from "../../jobs/index.js"
import { record } from "../../services/activity.js"

const router = Router()
router.use(requireUser, requireRole("ADMIN"), requirePermission("canManageSettings"))

router.get("/health", async (_req, res) => {
  const started = performance.now()
  const [{ size }] = await prisma.$queryRaw`SELECT pg_database_size(current_database())::float AS size`
  send(res, {
    databaseMs: Math.round(performance.now() - started),
    databaseBytes: size,
    uptimeSeconds: Math.round(process.uptime()),
    memoryBytes: process.memoryUsage().rss,
    node: process.version,
    jobs: jobStatus(),
    services: {
      photos: env.has.cloudinary ? "cloudinary" : "this server",
      email: env.has.email,
      ai: env.has.ai,
      voiceNotes: env.has.voice,
      google: env.has.google,
      telegram: env.has.telegram,
    },
  })
})

// Everything except passwords, tokens and codes.
router.get("/export.json", async (req, res) => {
  const people = {
    omit: { password: true, resetPasswordToken: true, resetPasswordExpire: true, googleId: true, telegramId: true, tokenVersion: true },
  }
  const [users, reports, categories, regions, events, comments, feedback, policies, settings] = await Promise.all([
    prisma.user.findMany(people),
    prisma.report.findMany({ include: { location: true } }),
    prisma.reportCategory.findMany(),
    prisma.region.findMany(),
    prisma.reportEvent.findMany(),
    prisma.reportComment.findMany(),
    prisma.feedback.findMany(),
    prisma.systemPolicy.findMany(),
    prisma.systemSetting.findMany(),
  ])
  const anonymous = new Set(reports.filter(({ isAnonymous }) => isAnonymous).map(({ id }) => id))
  const reporterOf = Object.fromEntries(reports.map(({ id, reporterId }) => [id, reporterId]))
  const hide = (row, key) => (anonymous.has(row.reportId) && row[key] === reporterOf[row.reportId] ? { ...row, [key]: null } : row)
  await record(req.user, "DATA_EXPORTED", { type: "BACKUP" }, "Exported all data")
  res.attachment(`negari-data-${new Date().toISOString().slice(0, 10)}.json`)
  res.json({
    exportedAt: new Date(),
    users,
    reports: reports.map((report) => (report.isAnonymous ? { ...report, reporterId: null } : report)),
    categories,
    regions,
    events: events.map((event) => hide(event, "actorId")),
    comments: comments.map((comment) => hide(comment, "authorId")),
    feedback,
    policies,
    settings,
  })
})

export default router

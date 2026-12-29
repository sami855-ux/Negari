import { Router } from "express"
import { z } from "zod"
import { badRequest, forbidden } from "../../lib/errors.js"
import { toCsv } from "../../lib/csv.js"
import { boundingBox, distanceMeters } from "../../lib/geo.js"
import { created, done, id, pageMeta, send, toPage } from "../../lib/http.js"
import prisma from "../../lib/prisma.js"
import { removeFiles, saveImage, saveVideo } from "../../lib/storage.js"
import { requirePermission, requireRole, requireUser } from "../../middleware/auth.js"
import { createLimit, writeLimit } from "../../middleware/limits.js"
import { once } from "../../middleware/once.js"
import { oneAudio, proofFiles, reportFiles } from "../../middleware/upload.js"
import { validate } from "../../middleware/validate.js"
import { emitTo } from "../../realtime/socket.js"
import { record } from "../../services/activity.js"
import { notify } from "../../services/notify.js"
import { TEXTS } from "../../services/texts.js"
import { transcribe } from "../../services/triage.js"
import { person } from "../users/users.service.js"
import { loadReport, scopeFor } from "./reports.access.js"
import { listAlerts } from "./reports.alerts.js"
import { addCost, removeCost, sumOf } from "./reports.costs.js"
import { merge, separate } from "./reports.merge.js"
import { codeOf, included, isStaff, lateReports, numberOf, present, visible } from "./reports.present.js"
import * as schemas from "./reports.schemas.js"
import * as reports from "./reports.service.js"

const router = Router()
router.use(requireUser)

const images = (files = [], folder = "reports") => Promise.all(files.map((file) => saveImage(file, folder)))
// Files are stored first. If the report doesn't take them, they go again.
const orRemove = (files, work) =>
  work.catch((error) => {
    removeFiles(files)
    throw error
  })
const viewsReports = (req, _res, next) => {
  if (isStaff(req.user) && !req.can.canViewReports) throw forbidden("Your role can't see reports", "MISSING_PERMISSION")
  next()
}

const buildWhere = (user, { status, severity, q, overdue, unassigned, held, danger, from, to, officerId, workerId, ...rest }) => ({
  AND: [
    scopeFor(user),
    {
      ...(status?.length && { status: { in: status } }),
      ...(severity?.length && { severity: { in: severity } }),
      ...(rest.categoryId && { categoryId: rest.categoryId }),
      ...(rest.regionId && { regionId: rest.regionId }),
      ...(rest.teamId && { teamId: rest.teamId }),
      ...(held && { heldAt: { not: null } }),
      ...(danger && { isDanger: true }),
      ...(officerId && { assignedToId: officerId }),
      ...(workerId && { assignedToWorkerId: workerId }),
      ...(unassigned && { assignedToWorkerId: null }),
      ...((from || to) && { createdAt: { gte: from, lte: to } }),
    },
    overdue ? lateReports() : {},
    q
      ? {
          OR: [
            { title: { contains: q, mode: "insensitive" } },
            { description: { contains: q, mode: "insensitive" } },
            { location: { address: { contains: q, mode: "insensitive" } } },
            ...(numberOf(q) ? [{ number: numberOf(q) }] : []),
          ],
        }
      : {},
  ],
})

const ORDER = {
  newest: { createdAt: "desc" },
  oldest: { createdAt: "asc" },
  due: [{ dueAt: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }],
  support: [{ supports: { _count: "desc" } }, { createdAt: "desc" }],
}

router.get("/", viewsReports, validate({ query: schemas.list }), async (req, res) => {
  const { page, pageSize, sort, ...filters } = req.input.query
  const where = buildWhere(req.user, filters)
  const [rows, total, statuses] = await Promise.all([
    prisma.report.findMany({ where, include: included(req.user.id), orderBy: ORDER[sort], ...toPage({ page, pageSize }) }),
    prisma.report.count({ where }),
    prisma.report.groupBy({ by: ["status"], where: buildWhere(req.user, { ...filters, status: undefined }), _count: true }),
  ])
  send(
    res,
    rows.map((row) => present(row, req.user)),
    { ...pageMeta({ page, pageSize }, total), statuses: Object.fromEntries(statuses.map((row) => [row.status, row._count])) }
  )
})

router.get("/feed", validate({ query: schemas.feed }), async (req, res) => {
  const { page, pageSize, latitude, longitude, radius, status, categoryId } = req.input.query
  const here = latitude !== undefined && longitude !== undefined ? { latitude, longitude } : null
  const where = {
    ...visible,
    ...(status?.length && { status: { in: status } }),
    ...(categoryId && { categoryId }),
    ...(here && { location: boundingBox(here, radius) }),
  }
  const [rows, total] = await Promise.all([
    prisma.report.findMany({ where, include: included(req.user.id), orderBy: { createdAt: "desc" }, ...toPage({ page, pageSize }) }),
    prisma.report.count({ where }),
  ])
  send(
    res,
    rows.map((row) => ({ ...present(row, req.user), ...(here && { distance: Math.round(distanceMeters(here, row.location)) }) })),
    pageMeta({ page, pageSize }, total)
  )
})

router.get("/nearby", validate({ query: schemas.nearby }), async (req, res) =>
  send(res, await reports.findNearby(req.input.query, req.user))
)

router.get("/alerts", requireRole("OFFICER", "ADMIN"), async (req, res) => send(res, await listAlerts(req.user)))

router.get("/export.csv", requirePermission("canExportReports"), viewsReports, validate({ query: schemas.list }), async (req, res) => {
  const { page: _page, pageSize: _size, sort, ...filters } = req.input.query
  const rows = await prisma.report.findMany({
    where: buildWhere(req.user, filters),
    include: { ...included(req.user.id), costs: { select: { quantity: true, unitPrice: true } } },
    orderBy: ORDER[sort],
    take: 10_000,
  })
  const csv = toCsv(
    [
      ["Code", (row) => codeOf(row.number)],
      ["Title", (row) => row.title],
      ["Status", (row) => row.status],
      ["Severity", (row) => row.severity],
      ["Category", (row) => row.category?.name],
      ["Region", (row) => row.region?.name],
      ["Address", (row) => row.location.address],
      ["Latitude", (row) => row.location.latitude],
      ["Longitude", (row) => row.location.longitude],
      ["Reported by", (row) => (row.isAnonymous ? "Anonymous" : row.reporter.username)],
      ["Team", (row) => row.team?.name],
      ["Officer", (row) => row.assignedTo?.username],
      ["Worker", (row) => row.assignedToWorker?.username],
      ["Supporters", (row) => row._count.supports],
      ["Reported", (row) => row.createdAt],
      ["Due", (row) => row.dueAt],
      ["Resolved", (row) => row.resolvedAt],
      ["Rating", (row) => row.feedback?.rating],
      ["Costs", (row) => sumOf(row.costs)],
    ],
    rows
  )
  await record(req.user, "EXPORT_LOGS", { type: "REPORT" }, `Exported ${rows.length} reports`)
  res.type("text/csv").attachment(`negari-reports-${new Date().toISOString().slice(0, 10)}.csv`).send(`\ufeff${csv}`)
})

router.post("/transcribe", createLimit, oneAudio, async (req, res) => {
  if (!req.file) throw badRequest("Record a voice note first")
  send(res, { text: await transcribe(req.file) })
})

router.post("/", requireRole("CITIZEN"), once, createLimit, reportFiles, validate({ body: schemas.create }), async (req, res) => {
  const [photos, video] = await Promise.all([
    images(req.files?.images),
    req.files?.video?.[0] ? saveVideo(req.files.video[0], "reports") : null,
  ])
  const report = await orRemove([...photos, video], reports.createReport(req.input.body, { images: photos, video }, req.user))
  created(res, present(report, req.user))
})

router.get("/:id", validate({ params: id }), async (req, res) =>
  send(res, await reports.getReport(req.input.params.id, req.user, req.can))
)

router.patch("/:id", validate({ params: id, body: schemas.edit }), async (req, res) =>
  send(res, await reports.edit(req.input.params.id, req.input.body, req.user, req.can))
)

router.delete("/:id", validate({ params: id }), async (req, res) => {
  await reports.remove(req.input.params.id, req.user, req.can)
  done(res)
})

const step = (path, schema, run) =>
  router.post(`/:id/${path}`, once, validate({ params: id, ...(schema && { body: schema }) }), async (req, res) =>
    send(res, await run(req.input.params.id, req.input.body, req.user, req.can))
  )

const stepWithPhotos = (path, schema, run, check = () => {}) =>
  router.post(`/:id/${path}`, once, proofFiles, validate({ params: id, body: schema }), async (req, res) => {
    check(req)
    const photos = await images(req.files, "proof")
    send(res, await orRemove(photos, run(req.input.params.id, req.input.body, photos, req.user, req.can, req.files)))
  })

step("verify", schemas.verify, reports.verify)
step("request-info", schemas.reason, reports.requestInfo)
step("reject", schemas.reason, reports.reject)
step("assign", schemas.assign, reports.assign)
step("reassign", schemas.reassign, reports.reassign)
step("start", null, (reportId, _body, user, can) => reports.start(reportId, user, can))
step("confirm", schemas.confirm, reports.confirm)
step("reopen", schemas.reason, reports.reopen)
step("hold", schemas.hold, reports.hold)
step("resume", null, (reportId, _body, user, can) => reports.resume(reportId, user, can))
step("hand-back", schemas.reason, reports.handBack)
step("answer-alert", null, (reportId, _body, user, can) => reports.answerAlert(reportId, user, can))
step("merge", schemas.merge, async (reportId, body, user, can) => reports.getReport(await merge(reportId, body, user, can), user, can))
step("separate", null, async (reportId, _body, user, can) => {
  await separate(reportId, user, can)
  return reports.getReport(reportId, user, can)
})
step("costs", schemas.cost, addCost)
stepWithPhotos("provide-info", schemas.reason, reports.provideInfo)
stepWithPhotos("progress", schemas.reason, reports.progress)
stepWithPhotos("resolve", schemas.resolve, reports.resolve, (req) => {
  if (req.user.role === "WORKER" && !req.files?.length) throw badRequest("Add a photo of the finished work", "PHOTO_NEEDED")
})

router.delete("/:id/costs/:costId", validate({ params: id.extend({ costId: z.uuid() }) }), async (req, res) =>
  send(res, await removeCost(req.input.params.id, req.input.params.costId, req.user, req.can))
)

router.put("/:id/support", validate({ params: id }), async (req, res) =>
  send(res, await reports.setSupport(req.input.params.id, req.user, req.can, true))
)
router.delete("/:id/support", validate({ params: id }), async (req, res) =>
  send(res, await reports.setSupport(req.input.params.id, req.user, req.can, false))
)

const presentComment = (comment, report, viewer) => {
  const isReporter = comment.authorId === report.reporterId
  return {
    id: comment.id,
    body: comment.body,
    isInternal: comment.isInternal,
    isReporter,
    isMine: comment.authorId === viewer.id,
    author: isReporter && report.isAnonymous && comment.authorId !== viewer.id ? null : comment.author,
    createdAt: comment.createdAt,
  }
}

const loadInvolved = async (req) => {
  const { report, isInvolved } = await loadReport(req.input.params.id, req.user)
  if (!isInvolved) throw forbidden("Only the people working on this report can see its comments")
  return report
}

router.get("/:id/comments", validate({ params: id }), async (req, res) => {
  const report = await loadInvolved(req)
  const comments = await prisma.reportComment.findMany({
    where: { reportId: report.id, ...(req.user.role === "CITIZEN" && { isInternal: false }) },
    include: { author: { select: person } },
    orderBy: { createdAt: "asc" },
  })
  send(res, comments.map((comment) => presentComment(comment, report, req.user)))
})

router.post("/:id/comments", once, writeLimit, validate({ params: id, body: schemas.comment }), async (req, res) => {
  const report = await loadInvolved(req)
  const { body, isInternal } = req.input.body
  if (isInternal && req.user.role === "CITIZEN") throw forbidden("Internal notes are for staff")
  const comment = await prisma.reportComment.create({
    data: { reportId: report.id, authorId: req.user.id, body, isInternal },
    include: { author: { select: person } },
  })
  const others = [!isInternal && report.reporterId, report.assignedToId, report.assignedToWorkerId]
  const isHidden = report.isAnonymous && req.user.id === report.reporterId
  await notify(others.filter((userId) => userId && userId !== req.user.id), {
    type: "COMMENT",
    title: TEXTS.commented(isHidden ? null : req.user.username),
    message: body.slice(0, 140),
    metadata: { reportId: report.id, code: codeOf(report.number) },
    from: isHidden ? undefined : req.user,
  })
  others.filter(Boolean).forEach((userId) => emitTo(userId, "comment", { reportId: report.id }))
  created(res, presentComment(comment, report, req.user))
})

export default router

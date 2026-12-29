import { conflict, forbidden, notFound } from "../../lib/errors.js"
import { boundingBox, centerOf, distanceMeters, isInside } from "../../lib/geo.js"
import logger from "../../lib/logger.js"
import prisma from "../../lib/prisma.js"
import { removeFiles } from "../../lib/storage.js"
import { emitTo } from "../../realtime/socket.js"
import { record } from "../../services/activity.js"
import { notify } from "../../services/notify.js"
import { getSettings } from "../../services/settings.js"
import { TEXTS } from "../../services/texts.js"
import { triage } from "../../services/triage.js"
import { OPEN } from "../users/users.service.js"
import { actionsFor, loadReport } from "./reports.access.js"
import { codeOf, included, present, presentEvent } from "./reports.present.js"

const HOUR = 3_600_000
const target = (report) => ({ type: "REPORT", id: report.id, label: codeOf(report.number) })
const involved = (report) => [report.reporterId, report.assignedToId, report.assignedToWorkerId].filter(Boolean)
const refresh = (report) => involved(report).forEach((userId) => emitTo(userId, "report", { id: report.id }))
const meta = (report) => ({ reportId: report.id, code: codeOf(report.number) })

const addEvent = (reportId, type, actor, { note, images = [] } = {}, db = prisma) =>
  db.reportEvent.create({ data: { reportId, type, actorId: actor?.id, actorRole: actor?.role, note, images } })

const findRegion = async (point) => {
  const regions = await prisma.region.findMany({
    include: { users: { where: { role: "OFFICER", isActive: true }, select: { id: true } } },
  })
  const exact = regions.find((region) => isInside(point, region.polygon))
  if (exact) return { region: exact, staffed: exact.users.length ? exact : nearest(regions, point) }
  return { region: null, staffed: nearest(regions, point) }
}

const nearest = (regions, point) =>
  regions
    .filter((region) => region.users.length && centerOf(region.polygon))
    .map((region) => ({ region, distance: distanceMeters(point, centerOf(region.polygon)) }))
    .sort((a, b) => a.distance - b.distance)[0]?.region ?? null

const leastBusy = async (region) => {
  if (!region) return null
  const officers = await prisma.user.findMany({
    where: { id: { in: region.users.map(({ id }) => id) } },
    select: { id: true, _count: { select: { reportsAssignedToMe: { where: { status: { in: OPEN } } } } } },
  })
  return officers.sort((a, b) => a._count.reportsAssignedToMe - b._count.reportsAssignedToMe)[0]?.id ?? null
}

export const createReport = async (input, media, user) => {
  const settings = await getSettings()
  if (input.isAnonymous && !settings.allowAnonymous) throw forbidden("Anonymous reports are switched off right now", "NO_ANONYMOUS")
  if (input.categoryId && !(await prisma.reportCategory.findUnique({ where: { id: input.categoryId } }))) {
    throw notFound("This category")
  }
  const { region, staffed } = await findRegion(input)
  const severity = input.isUrgent ? "HIGH" : "MEDIUM"
  const report = await prisma.report.create({
    data: {
      title: input.title,
      description: input.description,
      imageUrls: media.images,
      videoUrl: media.video,
      severity,
      isAnonymous: input.isAnonymous,
      tags: input.tags,
      dueAt: new Date(Date.now() + settings.slaHours[severity] * HOUR),
      location: {
        create: { latitude: input.latitude, longitude: input.longitude, address: input.address, city: input.city, region: input.area },
      },
      reporter: { connect: { id: user.id } },
      ...(input.categoryId && { category: { connect: { id: input.categoryId } } }),
      ...(region && { region: { connect: { id: region.id } } }),
      ...(staffed && { assignedTo: { connect: { id: await leastBusy(staffed) } } }),
      events: { create: { type: "REPORTED", actorId: user.id, actorRole: user.role } },
    },
    include: included(user.id),
  })
  await record(
    report.isAnonymous ? null : user,
    "REPORT_SUBMITTED",
    target(report),
    report.isAnonymous ? "An anonymous report arrived" : `Reported "${report.title}"`
  )
  const admins = report.assignedToId
    ? []
    : await prisma.user.findMany({ where: { role: "ADMIN", isActive: true }, select: { id: true } })
  await notify(report.assignedToId ?? admins.map(({ id }) => id), {
    type: "NEW_REPORT",
    title: report.assignedToId ? "New report" : "New report without an officer",
    message: report.title,
    metadata: meta(report),
  })
  if (settings.triageEnabled) sortReport(report, input, settings).catch((error) => logger.error({ err: error }, "Sorting a report failed"))
  return report
}

// Sorting only fills in what nobody has chosen yet. The officer has the last word.
export const sortReport = async (report, { categoryId, isUrgent }, settings) => {
  const categories = await prisma.reportCategory.findMany({ select: { id: true, name: true } })
  const result = await triage({ title: report.title, description: report.description, imageUrls: report.imageUrls, categories })
  const suggested = categories.find(({ name }) => name === result.category)
  const isSpam = result.spam >= settings.spamThreshold
  const raise = !isUrgent && !isSpam
  await prisma.report.updateMany({
    where: { id: report.id, status: "PENDING" },
    data: {
      triage: { ...result, isSpam },
      spamScore: result.spam,
      toxicityScore: result.toxicity,
      confidenceScore: result.confidence,
      ...(!categoryId && suggested && { categoryId: suggested.id }),
      ...(raise && {
        severity: result.severity,
        dueAt: new Date(report.createdAt.getTime() + settings.slaHours[result.severity] * HOUR),
      }),
    },
  })
  refresh(report)
  if (raise && result.severity === "CRITICAL" && report.assignedToId) {
    await notify(report.assignedToId, { type: "SYSTEM_ALERT", title: "Someone may be in danger", message: report.title, metadata: meta(report) })
  }
}

export const findNearby = async ({ categoryId, ...point }, user) => {
  const { duplicateRadius } = await getSettings()
  const reports = await prisma.report.findMany({
    where: {
      status: { in: ["VERIFIED", "IN_PROGRESS"] },
      isPublic: { not: false },
      reporterId: { not: user.id },
      ...(categoryId && { categoryId }),
      location: boundingBox(point, duplicateRadius),
    },
    include: included(user.id),
    take: 20,
  })
  return reports
    .map((report) => ({ ...present(report, user), distance: Math.round(distanceMeters(point, report.location)) }))
    .filter(({ distance }) => distance <= duplicateRadius)
    .sort((a, b) => a.distance - b.distance)
    .slice(0, 5)
}

export const getReport = async (id, user, can) => {
  const { report, isInvolved } = await loadReport(id, user)
  const settings = await getSettings()
  const events = await prisma.reportEvent.findMany({
    where: { reportId: id },
    include: { actor: { select: { id: true, username: true, profilePicture: true, role: true } } },
    orderBy: { createdAt: "asc" },
  })
  return {
    ...present(report, user),
    trail: events.map((event) =>
      isInvolved ? presentEvent(event, report, user) : { id: event.id, type: event.type, role: event.actorRole, createdAt: event.createdAt }
    ),
    actions: actionsFor(report, user, can, settings),
  }
}

const move = async (id, user, can, action, build) => {
  const { report } = await loadReport(id, user)
  const settings = await getSettings()
  if (!actionsFor(report, user, can, settings).includes(action)) {
    throw conflict("This step isn't open right now. Refresh to see the latest state.", "STEP_CLOSED")
  }
  const { data, event, note, images, also, activity, notices = [] } = await build(report, settings)
  const updated = await prisma.$transaction(async (db) => {
    const { count } = await db.report.updateMany({
      where: { id, status: report.status, assignedToWorkerId: report.assignedToWorkerId },
      data,
    })
    if (!count) throw conflict("Someone else just changed this report. Refresh to see it.", "CHANGED")
    if (event) await addEvent(id, event, user, { note, images }, db)
    if (also) await also(db)
    return db.report.findUnique({ where: { id }, include: included(user.id) })
  })
  // The log must not name someone who asked to stay anonymous.
  const actor = report.isAnonymous && user.id === report.reporterId ? null : user
  if (activity) await record(actor, activity[0], target(report), activity[1])
  for (const [recipients, notice] of notices) {
    const others = [recipients].flat().filter((userId) => userId !== user.id)
    await notify(others, { metadata: meta(report), from: actor ?? undefined, ...notice })
  }
  refresh(updated)
  return getReport(id, user, can)
}

const shiftDue = (report, severity, { slaHours }) =>
  severity && severity !== report.severity
    ? { severity, dueAt: new Date(report.createdAt.getTime() + slaHours[severity] * HOUR), escalatedAt: null }
    : {}

export const verify = (id, { severity, categoryId, note }, user, can) =>
  move(id, user, can, "verify", (report, settings) => ({
    data: {
      status: "VERIFIED",
      verifiedAt: new Date(),
      rejectedAt: null,
      rejectionReason: null,
      ...(categoryId && { categoryId }),
      ...shiftDue(report, severity, settings),
      ...(!report.assignedToId && user.role === "OFFICER" && { assignedToId: user.id }),
    },
    event: "VERIFIED",
    note,
    activity: ["REPORT_VERIFIED", `Verified "${report.title}"`],
    notices: [[report.reporterId, { type: "STATUS_UPDATED", title: TEXTS.verified.title, message: TEXTS.verified.message(report.title) }]],
  }))

export const requestInfo = (id, { note }, user, can) =>
  move(id, user, can, "request-info", (report) => ({
    data: { status: "NEEDS_MORE_INFO" },
    event: "INFO_REQUESTED",
    note,
    activity: ["STATUS_CHANGED", `Asked for more about "${report.title}"`],
    notices: [[report.reporterId, { type: "STATUS_UPDATED", title: TEXTS.infoNeeded.title, message: note }]],
  }))

export const provideInfo = (id, { note }, images, user, can) =>
  move(id, user, can, "provide-info", (report) => ({
    data: { status: "PENDING", imageUrls: [...report.imageUrls, ...images] },
    event: "INFO_PROVIDED",
    note,
    images,
    notices: [[report.assignedToId, { type: "COMMENT", title: "More details arrived", message: `For "${report.title}"` }]],
  }))

export const reject = (id, { note }, user, can) =>
  move(id, user, can, "reject", (report) => ({
    data: { status: "REJECTED", rejectedAt: new Date(), rejectionReason: note, assignedToWorkerId: null, assignedAt: null },
    event: "REJECTED",
    note,
    activity: ["STATUS_CHANGED", `Declined "${report.title}"`],
    notices: [
      [report.reporterId, { type: "STATUS_UPDATED", title: TEXTS.declined.title, message: note }],
      [report.assignedToWorkerId, { type: "STATUS_UPDATED", title: TEXTS.taskCancelled.title, message: report.title }],
    ],
  }))

const activeUser = async (id, role) => {
  const user = await prisma.user.findFirst({ where: { id, role, isActive: true, deletedAt: null } })
  if (!user) throw notFound(role === "WORKER" ? "This worker" : "This officer")
  return user
}

export const assign = (id, { workerId, note }, user, can) =>
  move(id, user, can, "assign", async (report) => {
    const worker = await activeUser(workerId, "WORKER")
    if (worker.id === report.assignedToWorkerId) throw conflict(`${worker.username} already has this task`, "SAME_WORKER")
    return {
      data: { status: "VERIFIED", assignedToWorkerId: worker.id, assignedAt: new Date(), inProgressAt: null },
      event: "ASSIGNED",
      note,
      activity: ["REPORT_ASSIGNED", `Gave "${report.title}" to ${worker.username}`],
      notices: [
        [worker.id, { type: "ASSIGNED_TO_YOU", title: TEXTS.newTask.title, message: report.title }],
        [report.reporterId, { type: "ASSIGNED_WORKER", title: TEXTS.workerChosen.title, message: TEXTS.workerChosen.message(report.title) }],
        [report.assignedToWorkerId, { type: "STATUS_UPDATED", title: TEXTS.taskMoved.title, message: report.title }],
      ],
    }
  })

export const reassign = (id, { officerId }, user, can) =>
  move(id, user, can, "reassign", async (report) => {
    const officer = await activeUser(officerId, "OFFICER")
    return {
      data: { assignedToId: officer.id },
      activity: ["REPORT_ASSIGNED", `Moved "${report.title}" to officer ${officer.username}`],
      notices: [[officer.id, { type: "ASSIGNED_TO_YOU", title: "New report for you", message: report.title }]],
    }
  })

export const start = (id, user, can) =>
  move(id, user, can, "start", (report) => ({
    data: { status: "IN_PROGRESS", inProgressAt: new Date() },
    event: "STARTED",
    activity: ["STATUS_CHANGED", `Started work on "${report.title}"`],
    notices: [[[report.reporterId, report.assignedToId], { type: "STATUS_UPDATED", title: TEXTS.started.title, message: report.title }]],
  }))

export const progress = (id, { note }, images, user, can) =>
  move(id, user, can, "progress", (report) => ({
    data: { updatedAt: new Date() },
    event: "PROGRESS",
    note,
    images,
    activity: ["REPORT_UPDATED", `Posted an update on "${report.title}"`],
    notices: [[[report.reporterId, report.assignedToId], { type: "STATUS_UPDATED", title: TEXTS.progress.title, message: note }]],
  }))

export const resolve = (id, { note }, images, user, can) =>
  move(id, user, can, "resolve", (report) => ({
    data: { status: "RESOLVED", resolvedAt: new Date(), resolutionNote: note, resolutionImages: images, confirmedAt: null },
    event: "RESOLVED",
    note,
    images,
    activity: ["REPORT_RESOLVED", `Resolved "${report.title}"`],
    notices: [
      [report.reporterId, { type: "STATUS_UPDATED", title: TEXTS.fixed.title, message: TEXTS.fixed.message(report.title) }],
      [report.assignedToId, { type: "STATUS_UPDATED", title: "Report resolved", message: report.title }],
    ],
  }))

export const confirm = (id, { rating, comment }, user, can) =>
  move(id, user, can, "confirm", (report) => ({
    data: { confirmedAt: new Date() },
    event: "CONFIRMED",
    note: comment,
    also: (db) =>
      db.feedback.upsert({
        where: { reportId: id },
        create: { reportId: id, rating, comment },
        update: { rating, comment, reply: null, repliedAt: null },
      }),
    notices: [[[report.assignedToId, report.assignedToWorkerId], { type: "FEEDBACK", title: TEXTS.rated(rating), message: comment || report.title }]],
  }))

export const reopen = (id, { note }, user, can) =>
  move(id, user, can, "reopen", (report, settings) => ({
    data: {
      status: "VERIFIED",
      resolvedAt: null,
      inProgressAt: null,
      confirmedAt: null,
      escalatedAt: null,
      reopenCount: { increment: 1 },
      dueAt: new Date(Date.now() + settings.slaHours[report.severity] * HOUR),
    },
    event: "REOPENED",
    note,
    activity: ["REPORT_REOPENED", `Reopened "${report.title}"`],
    notices: [[[report.reporterId, report.assignedToId, report.assignedToWorkerId], { type: "REPORT_REOPENED", title: TEXTS.reopened.title, message: note }]],
  }))

export const edit = (id, { severity, ...changes }, user, can) =>
  move(id, user, can, "edit", (report, settings) => ({
    data: { ...changes, ...shiftDue(report, severity, settings) },
    activity: ["REPORT_UPDATED", `Edited "${report.title}"`],
  }))

export const remove = async (id, user, can) => {
  const { report } = await loadReport(id, user)
  const actions = actionsFor(report, user, can, await getSettings())
  if (!actions.includes("delete") && !actions.includes("withdraw")) throw forbidden("This report can't be removed any more")
  const events = await prisma.reportEvent.findMany({ where: { reportId: id }, select: { images: true } })
  await prisma.$transaction([
    prisma.feedback.deleteMany({ where: { reportId: id } }),
    prisma.report.delete({ where: { id } }),
    prisma.location.delete({ where: { id: report.locationId } }),
  ])
  removeFiles([...report.imageUrls, report.videoUrl, ...report.resolutionImages, ...events.flatMap(({ images }) => images)])
  const actor = report.isAnonymous && report.reporterId === user.id ? null : user
  await record(actor, "DELETE_REPORT", target(report), `Removed "${report.title}"`)
  refresh(report)
}

export const setSupport = async (id, user, can, on) => {
  const { report } = await loadReport(id, user)
  if (!actionsFor(report, user, can, await getSettings()).includes("support")) throw conflict("This report can't be supported", "STEP_CLOSED")
  const key = { reportId: id, userId: user.id }
  if (on) await prisma.reportSupport.upsert({ where: { reportId_userId: key }, create: key, update: {} })
  else await prisma.reportSupport.deleteMany({ where: key })
  return { supportCount: await prisma.reportSupport.count({ where: { reportId: id } }), isSupported: on }
}

export const escalateOverdue = async () => {
  const late = await prisma.report.findMany({
    where: { status: { in: OPEN }, dueAt: { lt: new Date() }, escalatedAt: null },
    take: 200,
  })
  if (!late.length) return 0
  const admins = await prisma.user.findMany({ where: { role: "ADMIN", isActive: true }, select: { id: true } })
  for (const report of late) {
    const { count } = await prisma.report.updateMany({ where: { id: report.id, escalatedAt: null }, data: { escalatedAt: new Date() } })
    if (!count) continue
    await addEvent(report.id, "ESCALATED", null)
    await record(null, "REPORT_ESCALATED", target(report), `"${report.title}" is past its due time`)
    await notify([report.assignedToId, ...admins.map(({ id }) => id)], {
      type: "OVERDUE",
      title: "Report is overdue",
      message: report.title,
      metadata: meta(report),
    })
  }
  return late.length
}


import { Prisma } from "@prisma/client"
import { badRequest, conflict, forbidden, notFound } from "../../lib/errors.js"
import { boundingBox, distanceMeters } from "../../lib/geo.js"
import logger from "../../lib/logger.js"
import prisma from "../../lib/prisma.js"
import { removeFiles } from "../../lib/storage.js"
import { record } from "../../services/activity.js"
import { notify } from "../../services/notify.js"
import { findAdmins } from "../../services/people.js"
import { getSettings } from "../../services/settings.js"
import { HOLD_REASONS, TEXTS } from "../../services/texts.js"
import { triage } from "../../services/triage.js"
import { actionsFor, handles, loadReport } from "./reports.access.js"
import { raiseAlert } from "./reports.alerts.js"
import { listCosts } from "./reports.costs.js"
import { findSimilar } from "./reports.merge.js"
import { checkProof } from "./reports.proof.js"
import { HOUR, apply, meta, move, refresh, release, target } from "./reports.move.js"
import { sendToPartner } from "./reports.partner.js"
import { STAFF_EVENTS, included, present, presentEvent, visible } from "./reports.present.js"
import { findOffice, findRegion, officerOfTeam } from "./reports.routing.js"

export const createReport = async (input, media, user) => {
  const settings = await getSettings()
  if (input.isAnonymous && !settings.allowAnonymous) throw forbidden("Anonymous reports are switched off right now", "NO_ANONYMOUS")
  if (input.categoryId && !(await prisma.reportCategory.findUnique({ where: { id: input.categoryId } }))) {
    throw notFound("This category")
  }
  const { region, teamId, officerId } = await findOffice(input, input.categoryId)
  const severity = input.isUrgent ? "CRITICAL" : "MEDIUM"
  const report = await prisma.report.create({
    data: {
      title: input.title,
      description: input.description,
      imageUrls: media.images,
      videoUrl: media.video,
      severity,
      isAnonymous: input.isAnonymous,
      tags: input.tags,
      channel: input.channel,
      isApproximate: input.isApproximate,
      dueAt: new Date(Date.now() + settings.slaHours[severity] * HOUR),
      location: {
        create: { latitude: input.latitude, longitude: input.longitude, address: input.address, city: input.city, region: input.area },
      },
      reporter: { connect: { id: user.id } },
      ...(input.categoryId && { category: { connect: { id: input.categoryId } } }),
      ...(region && { region: { connect: { id: region.id } } }),
      ...(teamId && { team: { connect: { id: teamId } } }),
      ...(officerId && { assignedTo: { connect: { id: officerId } } }),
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
  if (input.isUrgent) await raiseAlert(report)
  else {
    await notify(report.assignedToId ?? (await findAdmins()), {
      type: "NEW_REPORT",
      title: report.assignedToId ? "New report" : "New report without an officer",
      message: report.title,
      metadata: meta(report),
    })
  }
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
  const office = !categoryId && suggested ? await findOffice(report.location, suggested.id) : null
  const { count } = await prisma.report.updateMany({
    where: { id: report.id, status: "PENDING", mergedIntoId: null },
    data: {
      triage: { ...result, isSpam },
      spamScore: result.spam,
      toxicityScore: result.toxicity,
      confidenceScore: result.confidence,
      ...(office && { categoryId: suggested.id }),
      ...(office?.teamId && { teamId: office.teamId, assignedToId: office.officerId }),
      ...(raise && {
        severity: result.severity,
        dueAt: new Date(report.createdAt.getTime() + settings.slaHours[result.severity] * HOUR),
      }),
    },
  })
  if (!count) return
  const sorted = await prisma.report.findUnique({ where: { id: report.id }, include: included() })
  refresh(sorted)
  if (raise && result.severity === "CRITICAL") await raiseAlert(sorted)
  else if (sorted.assignedToId !== report.assignedToId) {
    await notify(sorted.assignedToId, { type: "NEW_REPORT", title: "New report", message: report.title, metadata: meta(report) })
  }
}

export const findNearby = async ({ categoryId, ...point }, user) => {
  const { duplicateRadius } = await getSettings()
  const reports = await prisma.report.findMany({
    where: {
      ...visible,
      status: { in: ["VERIFIED", "IN_PROGRESS"] },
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

const withActor = { actor: { select: { id: true, username: true, profilePicture: true, role: true } } }
// A joined report also shows what happens to the one it belongs to. The first reporter's own words stay out.
const SHARED_EVENTS = ["VERIFIED", "ASSIGNED", "STARTED", "PROGRESS", "RESOLVED", "REOPENED", "REJECTED", "HELD", "RESUMED", "SENT_TO_PARTNER", "PARTNER_ACCEPTED"]

const trailOf = async (report, user, isInvolved) => {
  const isStaffView = user.role !== "CITIZEN"
  const events = await prisma.reportEvent.findMany({
    where: {
      OR: [
        { reportId: report.id },
        ...(report.mergedIntoId ? [{ reportId: report.mergedIntoId, type: { in: SHARED_EVENTS }, createdAt: { gte: report.mergedAt } }] : []),
      ],
      ...(!isStaffView && { type: { notIn: STAFF_EVENTS } }),
    },
    include: { ...withActor, report: { select: { reporterId: true, isAnonymous: true } } },
    orderBy: { createdAt: "asc" },
  })
  return events.map(({ report: owner, ...event }) =>
    isInvolved ? presentEvent(event, owner, user) : { id: event.id, type: event.type, role: event.actorRole, label: null, createdAt: event.createdAt }
  )
}

const detail = async (report, user, can, isInvolved = true) => {
  const settings = await getSettings()
  const actions = actionsFor(report, user, can, settings)
  const isTeam = handles(report, user) || report.assignedToWorkerId === user.id
  const [trail, similar, costs] = await Promise.all([
    trailOf(report, user, isInvolved),
    actions.includes("merge") ? findSimilar(report, user, settings) : [],
    isTeam ? listCosts(report.id) : null,
  ])
  return { ...present(report, user), trail, actions, ...(isTeam && { similar, ...costs }) }
}

export const getReport = async (id, user, can) => {
  const { report, isInvolved } = await loadReport(id, user)
  return detail(report, user, can, isInvolved)
}

/** Runs a step and answers with the report as it is now, even when it just left this person's desk. */
const take = async (id, user, can, action, build) => detail(await move(id, user, can, action, build), user, can)

const shiftDue = (report, severity, { slaHours }) => {
  if (!severity || severity === report.severity) return {}
  const from = report.dueAt?.getTime() ?? report.createdAt.getTime() + slaHours[report.severity] * HOUR
  return { severity, dueAt: new Date(from + (slaHours[severity] - slaHours[report.severity]) * HOUR), escalatedAt: null }
}

// A partner keeps the report they are working on, whatever its category says.
const teamOf = async (categoryId, { partner } = {}) => {
  if (categoryId === undefined) return {}
  const category = categoryId && (await prisma.reportCategory.findUnique({ where: { id: categoryId } }))
  if (categoryId && !category) throw notFound("This category")
  return { categoryId, ...(!partner && { teamId: category?.teamId ?? null }) }
}

const NO_PARTNER = { partner: Prisma.DbNull, partnerToken: null }

export const verify = (id, { severity, categoryId, note }, user, can) =>
  take(id, user, can, "verify", async (report, settings) => ({
    data: {
      status: "VERIFIED",
      verifiedAt: new Date(),
      rejectedAt: null,
      rejectionReason: null,
      ...(categoryId !== report.categoryId && (await teamOf(categoryId, report))),
      ...shiftDue(report, severity, settings),
      ...(!report.assignedToId && user.role === "OFFICER" && { assignedToId: user.id }),
    },
    event: "VERIFIED",
    note,
    activity: ["REPORT_VERIFIED", `Verified "${report.title}"`],
    notices: [[report.reporterId, { type: "STATUS_UPDATED", title: TEXTS.verified.title, message: TEXTS.verified.message(report.title) }]],
  }))

export const requestInfo = (id, { note }, user, can) =>
  take(id, user, can, "request-info", (report) => ({
    data: { status: "NEEDS_MORE_INFO" },
    event: "INFO_REQUESTED",
    note,
    activity: ["STATUS_CHANGED", `Asked for more about "${report.title}"`],
    notices: [[report.reporterId, { type: "STATUS_UPDATED", title: TEXTS.infoNeeded.title, message: note, onlyReporter: true }]],
  }))

export const provideInfo = (id, { note }, images, user, can) =>
  take(id, user, can, "provide-info", (report) => ({
    data: { status: "PENDING", imageUrls: [...report.imageUrls, ...images] },
    event: "INFO_PROVIDED",
    note,
    images,
    notices: [[report.assignedToId, { type: "COMMENT", title: "More details arrived", message: `For "${report.title}"` }]],
  }))

export const reject = (id, { note }, user, can) =>
  take(id, user, can, "reject", (report) => ({
    data: {
      ...release(report),
      ...NO_PARTNER,
      status: "REJECTED",
      rejectedAt: new Date(),
      rejectionReason: note,
      assignedToWorkerId: null,
      assignedAt: null,
    },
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
  take(id, user, can, "assign", async (report) => {
    const worker = await activeUser(workerId, "WORKER")
    if (worker.id === report.assignedToWorkerId) throw conflict(`${worker.username} already has this task`, "SAME_WORKER")
    return {
      data: {
        ...release(report),
        ...NO_PARTNER,
        ...(report.partner && (await teamOf(report.categoryId))),
        status: "VERIFIED",
        assignedToWorkerId: worker.id,
        assignedAt: new Date(),
        inProgressAt: null,
      },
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

const NEW_DESK = () => ({ handedAt: new Date(), escalationLevel: 0 })

const giveToOfficer = (report, officer, team) => ({
  data: { ...NEW_DESK(), ...(team && { ...NO_PARTNER, teamId: team.id }), assignedToId: officer.id },
  event: "MOVED",
  label: team?.name ?? officer.username,
  activity: ["REPORT_ASSIGNED", `Moved "${report.title}" to ${team ? `${team.name} (${officer.username})` : `officer ${officer.username}`}`],
  notices: [[officer.id, { type: "ASSIGNED_TO_YOU", title: "New report for you", message: report.title }]],
})

/** Hands a report to another officer, to a team, or to a partner that gets a private link. */
export const reassign = async (id, { officerId, teamId, note }, user, can) => {
  let partnerLink
  const report = await take(id, user, can, "reassign", async (report) => {
    if (officerId) return { ...giveToOfficer(report, await activeUser(officerId, "OFFICER")), note }
    const team = await prisma.team.findUnique({ where: { id: teamId } })
    if (!team) throw notFound("This team")
    if (team.kind === "PARTNER") {
      if (!can.canVerifyReports && !report.verifiedAt) throw forbidden("Verify the report first")
      const { link, ...step } = sendToPartner(report, team, note, user)
      partnerLink = link
      return step
    }
    const officer = await officerOfTeam(team.id, report.regionId)
    if (!officer) throw conflict(`Nobody in ${team.name} is there right now. Choose someone else.`, "NOBODY_THERE")
    return { ...giveToOfficer(report, await activeUser(officer, "OFFICER"), team), note }
  })
  return partnerLink ? { ...report, partnerLink } : report
}

export const hold = (id, { reason, note, until }, user, can) =>
  take(id, user, can, "hold", (report) => ({
    data: { heldAt: new Date(), holdReason: reason, holdNote: note, holdUntil: until, holdRemindedAt: null },
    event: "HELD",
    label: reason,
    note,
    activity: ["REPORT_HELD", `Put "${report.title}" on hold: ${HOLD_REASONS[reason].en.toLowerCase()}`],
    notices: [
      [
        [report.reporterId, report.assignedToId, report.assignedToWorkerId],
        { type: "STATUS_UPDATED", title: TEXTS.held.title, message: Object.fromEntries(["en", "am"].map((locale) => [locale, `${report.title}: ${HOLD_REASONS[reason][locale]}`])) },
      ],
    ],
  }))

export const resume = (id, user, can) =>
  take(id, user, can, "resume", (report) => ({
    data: release(report),
    event: "RESUMED",
    activity: ["REPORT_UPDATED", `Took "${report.title}" off hold`],
    notices: [[[report.reporterId, report.assignedToId, report.assignedToWorkerId], { type: "STATUS_UPDATED", title: TEXTS.resumed.title, message: report.title }]],
  }))

export const handBack = (id, { note }, user, can) =>
  take(id, user, can, "hand-back", (report) => ({
    data: { ...release(report), status: "VERIFIED", assignedToWorkerId: null, assignedAt: null, inProgressAt: null },
    event: "HANDED_BACK",
    note,
    activity: ["REPORT_UPDATED", `Handed "${report.title}" back`],
    notices: [[report.assignedToId, { type: "ASSIGNED_TO_YOU", title: `${user.username} can't do this`, message: note }]],
  }))

export const answerAlert = (id, user, can) =>
  take(id, user, can, "answer-alert", (report) => ({
    data: {
      alertAnsweredAt: new Date(),
      alertAnsweredById: user.id,
      ...(user.role === "OFFICER" && report.assignedToId !== user.id && { ...NEW_DESK(), assignedToId: user.id }),
    },
    event: "ALERT_ANSWERED",
    activity: ["ALERT_ANSWERED", `Answered the alert about "${report.title}"`],
    notices: [
      [report.reporterId, { type: "STATUS_UPDATED", title: TEXTS.alertSeen.title, message: TEXTS.alertSeen.message(report.title) }],
      [report.alertTo, { type: "STATUS_UPDATED", title: `${user.username} is on it`, message: report.title }],
    ],
  }))

export const start = (id, user, can) =>
  take(id, user, can, "start", (report) => ({
    data: { status: "IN_PROGRESS", inProgressAt: new Date() },
    event: "STARTED",
    activity: ["STATUS_CHANGED", `Started work on "${report.title}"`],
    notices: [[[report.reporterId, report.assignedToId], { type: "STATUS_UPDATED", title: TEXTS.started.title, message: report.title }]],
  }))

export const progress = (id, { note }, images, user, can) =>
  take(id, user, can, "progress", (report) => ({
    data: { updatedAt: new Date() },
    event: "PROGRESS",
    note,
    images,
    activity: ["REPORT_UPDATED", `Posted an update on "${report.title}"`],
    notices: [[[report.reporterId, report.assignedToId], { type: "STATUS_UPDATED", title: TEXTS.progress.title, message: note }]],
  }))

const supportersOf = async (report) => {
  const rows = await prisma.reportSupport.findMany({
    where: { reportId: report.id, userId: { not: report.reporterId }, user: { reportsSubmitted: { none: { mergedIntoId: report.id } } } },
    select: { userId: true },
  })
  return rows.map(({ userId }) => userId)
}

/** Everything a finished job writes down, whether a worker, an officer or a partner finished it. */
export const finish = async (report, { note, images, proof }) => ({
  data: {
    ...release(report),
    status: "RESOLVED",
    resolvedAt: new Date(),
    resolutionNote: note,
    resolutionImages: images,
    confirmedAt: null,
    proof: proof ?? Prisma.DbNull,
  },
  event: "RESOLVED",
  note,
  images,
  activity: ["REPORT_RESOLVED", `Resolved "${report.title}"`],
  notices: [
    [report.reporterId, { type: "STATUS_UPDATED", title: TEXTS.fixed.title, message: TEXTS.fixed.message(report.title) }],
    [report.assignedToId, { type: "STATUS_UPDATED", title: "Report resolved", message: report.title }],
    [await supportersOf(report), { type: "STATUS_UPDATED", title: TEXTS.fixedNearby.title, message: TEXTS.fixedNearby.message(report.title) }],
  ],
})

export const resolve = (id, { note, ...position }, images, user, can, photos = []) =>
  take(id, user, can, "resolve", async (report, settings) => {
    const proof = await checkProof(report, photos, position, settings)
    if (settings.requireProofPlace && user.role === "WORKER" && proof?.place === "UNKNOWN" && !report.isApproximate) {
      throw badRequest("Turn on location, so the photo shows it was taken at the place.", "PLACE_NEEDED")
    }
    return finish(report, { note, images, proof })
  })

export const confirm = (id, { rating, comment }, user, can) =>
  take(id, user, can, "confirm", (report) => ({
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

const openAgain = (report, settings, note) => ({
  data: {
    status: "VERIFIED",
    resolvedAt: null,
    inProgressAt: null,
    confirmedAt: null,
    escalatedAt: null,
    proof: Prisma.DbNull,
    reopenCount: { increment: 1 },
    dueAt: new Date(Date.now() + settings.slaHours[report.severity] * HOUR),
  },
  event: "REOPENED",
  note,
  activity: ["REPORT_REOPENED", `Reopened "${report.title}"`],
  notices: [[[report.reporterId, report.assignedToId, report.assignedToWorkerId], { type: "REPORT_REOPENED", title: TEXTS.reopened.title, message: note }]],
})

/** When someone with a joined report says it isn't fixed, the work itself opens again. */
export const reopen = async (id, { note }, user, can) => {
  const { report } = await loadReport(id, user)
  if (!report.mergedIntoId) return take(id, user, can, "reopen", (own, settings) => openAgain(own, settings, note))
  const settings = await getSettings()
  if (!actionsFor(report, user, can, settings).includes("reopen")) {
    throw conflict("This step isn't open right now. Refresh to see the latest state.", "STEP_CLOSED")
  }
  const main = await prisma.report.findUnique({ where: { id: report.mergedIntoId }, include: included() })
  await apply(main, user, openAgain(main, settings, note))
  return getReport(id, user, can)
}

export const edit = (id, { severity, categoryId, latitude, longitude, address, ...changes }, user, can) =>
  take(id, user, can, "edit", async (report, settings) => {
    const isMoved = latitude !== undefined && longitude !== undefined
    const region = isMoved ? await findRegion({ latitude, longitude }) : null
    return {
      data: {
        ...changes,
        ...(categoryId !== report.categoryId && (await teamOf(categoryId, report))),
        ...shiftDue(report, severity, settings),
        ...(isMoved && { isApproximate: false, regionId: region?.id ?? report.regionId }),
      },
      also:
        (isMoved || address !== undefined) &&
        ((db) =>
          db.location.update({
            where: { id: report.locationId },
            data: { address, ...(isMoved && { latitude, longitude, region: region?.name ?? report.location.region }) },
          })),
      activity: ["REPORT_UPDATED", `Edited "${report.title}"`],
    }
  })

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
  // Photos of the finished work belong to the report it is joined to.
  removeFiles([...report.imageUrls, report.videoUrl, ...(report.mergedIntoId ? [] : report.resolutionImages), ...events.flatMap(({ images }) => images)])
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

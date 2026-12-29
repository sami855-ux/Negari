import { conflict } from "../../lib/errors.js"
import { boundingBox, distanceMeters } from "../../lib/geo.js"
import prisma from "../../lib/prisma.js"
import { record } from "../../services/activity.js"
import { notify } from "../../services/notify.js"
import { getSettings } from "../../services/settings.js"
import { TEXTS } from "../../services/texts.js"
import { tellReporter } from "../bots/tell.js"
import { OPEN } from "../users/users.service.js"
import { actionsFor, loadReport, scopeFor } from "./reports.access.js"
import { HOUR, addEvent, apply, meta, mirror, move, refresh, target } from "./reports.move.js"
import { codeOf, included, present } from "./reports.present.js"

const PROGRESS = { IN_PROGRESS: 3, VERIFIED: 2, NEEDS_MORE_INFO: 1, PENDING: 1 }
const SEVERITY = { LOW: 0, MEDIUM: 1, HIGH: 2, CRITICAL: 3 }

/** Open reports close by that could be about the same problem. */
export const findSimilar = async (report, user, { duplicateRadius }) => {
  const rows = await prisma.report.findMany({
    where: {
      AND: [
        scopeFor(user),
        {
          id: { not: report.id },
          status: { in: OPEN },
          location: boundingBox(report.location, duplicateRadius),
          ...(report.categoryId && { OR: [{ categoryId: report.categoryId }, { categoryId: null }] }),
        },
      ],
    },
    include: included(user.id),
    take: 30,
  })
  return rows
    .map((row) => ({ ...present(row, user), distance: Math.round(distanceMeters(report.location, row.location)) }))
    .filter(({ distance }) => distance <= duplicateRadius)
    .sort((a, b) => a.distance - b.distance)
    .slice(0, 5)
}

/** Two reports about one problem become one. The one that is further along stays, else the older one. */
export const merge = async (id, { reportId }, user, can) => {
  if (id === reportId) throw conflict("Choose another report to join it with", "SAME_REPORT")
  const settings = await getSettings()
  const pair = await Promise.all([loadReport(id, user), loadReport(reportId, user)])
  const reports = pair.map(({ report }) => report)
  if (reports.some((report) => !actionsFor(report, user, can, settings).includes("merge"))) {
    throw conflict("Only two open reports can be joined. Refresh to see the latest state.", "STEP_CLOSED")
  }
  const [main, other] = reports.sort((a, b) => PROGRESS[b.status] - PROGRESS[a.status] || a.createdAt - b.createdAt)

  const voices = await prisma.reportSupport.findMany({ where: { reportId: other.id }, select: { userId: true } })
  const followers = await prisma.report.findMany({ where: { mergedIntoId: other.id }, select: { reporterId: true } })
  const people = [...new Set([other.reporterId, ...voices.map(({ userId }) => userId), ...followers.map(({ reporterId }) => reporterId)])]
  const isWorse = SEVERITY[other.severity] > SEVERITY[main.severity]

  await apply(main, user, {
    data: {
      updatedAt: new Date(),
      ...(isWorse && { severity: other.severity, ...(other.dueAt && main.dueAt && other.dueAt < main.dueAt && { dueAt: other.dueAt }) }),
    },
    event: "MERGED",
    label: codeOf(other.number),
    also: async (db) => {
      const { count } = await db.report.updateMany({
        where: { id: other.id, status: other.status, assignedToWorkerId: other.assignedToWorkerId, mergedIntoId: null },
        data: { ...mirror(main), mergedIntoId: main.id, mergedAt: new Date(), dueAt: null, partnerToken: null },
      })
      if (!count) throw conflict("Someone else just changed this report. Refresh to see it.", "CHANGED")
      await db.report.updateMany({ where: { mergedIntoId: other.id }, data: { mergedIntoId: main.id } })
      await db.reportSupport.createMany({
        data: people.filter((userId) => userId !== main.reporterId).map((userId) => ({ reportId: main.id, userId })),
        skipDuplicates: true,
      })
      await addEvent(other.id, "MERGED", user, { label: codeOf(main.number) }, db)
    },
    activity: ["REPORT_MERGED", `Joined ${codeOf(other.number)} with "${main.title}"`],
    notices: [[main.assignedToWorkerId, { type: "STATUS_UPDATED", title: "Another report about this", message: other.description.slice(0, 140) }]],
  })
  await notify(other.reporterId, { type: "STATUS_UPDATED", title: TEXTS.joined.title, message: TEXTS.joined.message(codeOf(main.number)), metadata: meta(other), from: user })
  if (other.assignedToWorkerId && other.assignedToWorkerId !== main.assignedToWorkerId) {
    await notify(other.assignedToWorkerId, { type: "STATUS_UPDATED", title: TEXTS.taskCancelled.title, message: other.title, metadata: meta(other), from: user })
  }
  refresh(other)
  await tellReporter(other, "MERGED", codeOf(main.number))
  return main.id
}

/** Takes a report out again when it turns out to be a different problem. It starts from the beginning. */
export const separate = async (id, user, can) => {
  const report = await move(id, user, can, "separate", (report, settings) => ({
    data: {
      mergedIntoId: null,
      mergedAt: null,
      status: "PENDING",
      verifiedAt: null,
      assignedToWorkerId: null,
      assignedAt: null,
      inProgressAt: null,
      resolvedAt: null,
      resolutionNote: null,
      resolutionImages: [],
      rejectedAt: null,
      rejectionReason: null,
      heldAt: null,
      holdReason: null,
      holdNote: null,
      holdUntil: null,
      handedAt: new Date(),
      dueAt: new Date(Date.now() + settings.slaHours[report.severity] * HOUR),
    },
    event: "SEPARATED",
    also: (db) => addEvent(report.mergedIntoId, "SEPARATED", user, { label: codeOf(report.number) }, db),
    notices: [[report.reporterId, { type: "STATUS_UPDATED", title: TEXTS.separated.title, message: report.title }]],
  }))
  await record(user, "REPORT_MERGED", target(report), `Took "${report.title}" out of a joined report`)
}

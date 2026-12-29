import { Prisma } from "@prisma/client"
import { conflict } from "../../lib/errors.js"
import prisma from "../../lib/prisma.js"
import { emitTo } from "../../realtime/socket.js"
import { record } from "../../services/activity.js"
import { notify } from "../../services/notify.js"
import { findAdmins } from "../../services/people.js"
import { getSettings } from "../../services/settings.js"
import { tellReporter } from "../bots/tell.js"
import { actionsFor, loadReport } from "./reports.access.js"
import { codeOf, included } from "./reports.present.js"

export const HOUR = 3_600_000
export const target = (report) => ({ type: "REPORT", id: report.id, label: codeOf(report.number) })
export const meta = (report) => ({ reportId: report.id, code: codeOf(report.number) })

export const refresh = (report) =>
  [...new Set([report.reporterId, report.assignedToId, report.assignedToWorkerId, ...(report.alertTo ?? [])])]
    .filter(Boolean)
    .forEach((userId) => emitTo(userId, "report", { id: report.id }))

/** Administrators see every emergency, so their screens keep up too. */
export const refreshAlerts = async ({ id, alertTo }) =>
  [...new Set([...alertTo, ...(await findAdmins())])].forEach((userId) => emitTo(userId, "alert", { id }))

export const addEvent = (reportId, type, actor, { note, label, images = [] } = {}, db = prisma) =>
  db.reportEvent.create({ data: { reportId, type, actorId: actor?.id, actorRole: actor?.role, note, label, images } })

/** Ends a pause. The time it lasted is added to the due time, so nobody is late because of it. */
export const release = (report) =>
  report.heldAt
    ? {
        heldAt: null,
        holdReason: null,
        holdNote: null,
        holdUntil: null,
        holdRemindedAt: null,
        ...(report.dueAt && { dueAt: new Date(report.dueAt.getTime() + Date.now() - report.heldAt.getTime()) }),
      }
    : {}

/** What a joined report shows of the one it belongs to. */
export const mirror = (main) => ({
  status: main.status === "NEEDS_MORE_INFO" ? "PENDING" : main.status,
  assignedToId: main.assignedToId,
  assignedToWorkerId: main.assignedToWorkerId,
  verifiedAt: main.verifiedAt,
  assignedAt: main.assignedAt,
  inProgressAt: main.inProgressAt,
  resolvedAt: main.resolvedAt,
  resolutionNote: main.resolutionNote,
  resolutionImages: main.resolutionImages,
  rejectedAt: main.rejectedAt,
  rejectionReason: main.rejectionReason,
  heldAt: main.heldAt,
  holdReason: main.holdReason,
  holdNote: main.holdNote,
  holdUntil: main.holdUntil,
  proof: main.proof ?? Prisma.DbNull,
  ...(main.status !== "RESOLVED" && { confirmedAt: null }),
})

const isStaffStep = (user) => user && user.role !== "CITIZEN"

/** Writes one step of a report down and tells everyone it concerns. */
export const apply = async (report, user, { data, event, label, note, images, also, after, activity, notices = [] }) => {
  const id = report.id
  const seesAlert = report.isDanger && report.alertedAt && !report.alertAnsweredAt && isStaffStep(user)
  const updated = await prisma.$transaction(async (db) => {
    const { count } = await db.report.updateMany({
      where: { id, status: report.status, assignedToWorkerId: report.assignedToWorkerId, mergedIntoId: report.mergedIntoId, heldAt: report.heldAt },
      data: { ...data, ...(seesAlert && { alertAnsweredAt: new Date(), alertAnsweredById: user.id }) },
    })
    if (!count) throw conflict("Someone else just changed this report. Refresh to see it.", "CHANGED")
    if (event) await addEvent(id, event, user, { note, label, images }, db)
    if (also) await also(db)
    const row = await db.report.findUnique({ where: { id }, include: included(user?.id) })
    if (row._count.joined) await db.report.updateMany({ where: { mergedIntoId: id }, data: mirror(row) })
    return row
  })
  after?.()
  if (seesAlert) await refreshAlerts(report)
  const joined = updated._count.joined ? await prisma.report.findMany({ where: { mergedIntoId: id } }) : []

  // The log must not name someone who asked to stay anonymous.
  const actor = report.isAnonymous && user?.id === report.reporterId ? null : user
  if (activity) await record(actor, activity[0], target(report), activity[1])
  for (const [recipients, { onlyReporter, ...notice }] of notices) {
    const people = [recipients].flat().filter(Boolean)
    await notify(people.filter((userId) => userId !== user?.id), { metadata: meta(report), from: actor ?? undefined, ...notice })
    if (onlyReporter || !people.includes(report.reporterId)) continue
    for (const other of joined) await notify(other.reporterId, { from: actor ?? undefined, ...notice, metadata: meta(other) })
  }
  for (const row of [updated, ...joined]) {
    refresh(row)
    if (row.reporterId !== user?.id) await tellReporter(row, event, note)
  }
  return updated
}

/** Checks that this step is open to this person right now, then takes it. */
export const move = async (id, user, can, action, build) => {
  const { report } = await loadReport(id, user)
  const settings = await getSettings()
  if (!actionsFor(report, user, can, settings).includes(action)) {
    throw conflict("This step isn't open right now. Refresh to see the latest state.", "STEP_CLOSED")
  }
  return apply(report, user, await build(report, settings))
}

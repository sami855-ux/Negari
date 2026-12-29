import { notFound } from "../../lib/errors.js"
import prisma from "../../lib/prisma.js"
import { isAway } from "../../services/people.js"
import { OPEN } from "../users/users.service.js"
import { included, isPublic } from "./reports.present.js"

/** The officer and the colleagues they stand in for today. */
export const deskOf = (user) => [user.id, ...(user.standsInFor ?? []).filter((colleague) => isAway(colleague)).map(({ id }) => id)]

// A joined report lives on in the one it belongs to, so staff only see that one.
export const scopeFor = (user) => {
  if (user.role === "ADMIN") return { mergedIntoId: null }
  if (user.role === "OFFICER") {
    return {
      mergedIntoId: null,
      OR: [
        { assignedToId: { in: deskOf(user) } },
        { isDanger: true, alertAnsweredAt: null, alertTo: { has: user.id } },
        ...(user.regionId ? [{ regionId: user.regionId }] : []),
        ...(user.teamId ? [{ teamId: user.teamId }] : []),
      ],
    }
  }
  if (user.role === "WORKER") return { mergedIntoId: null, assignedToWorkerId: user.id }
  return { reporterId: user.id }
}

const isWaitingFor = (report, user) => report.isDanger && !report.alertAnsweredAt && report.alertTo.includes(user.id)

export const handles = (report, user) =>
  user.role === "ADMIN" ||
  (user.role === "OFFICER" &&
    (deskOf(user).includes(report.assignedToId) ||
      isWaitingFor(report, user) ||
      (Boolean(user.regionId) && report.regionId === user.regionId) ||
      (Boolean(user.teamId) && report.teamId === user.teamId)))

export const loadReport = async (id, user) => {
  const report = await prisma.report.findUnique({ where: { id }, include: included(user.id) })
  const isInvolved =
    report && (report.reporterId === user.id || report.assignedToWorkerId === user.id || handles(report, user))
  if (!isInvolved && !(report && isPublic(report))) throw notFound("This report")
  return { report, isInvolved }
}

const canReopen = (report, settings) =>
  report.status === "RESOLVED" && !report.confirmedAt && report.resolvedAt?.getTime() + settings.reopenDays * 86_400_000 > Date.now()

export const actionsFor = (report, user, can, settings) => {
  const { status } = report
  const actions = []
  const add = (when, ...names) => when && actions.push(...names.filter((name) => !actions.includes(name)))
  const isReporter = report.reporterId === user.id
  const isHeld = Boolean(report.heldAt)
  const isOpen = OPEN.includes(status)
  const isAccepted = ["VERIFIED", "IN_PROGRESS"].includes(status)

  if (report.mergedIntoId) {
    add(handles(report, user) && can.canVerifyReports, "separate")
    add(isReporter && status === "RESOLVED" && !report.confirmedAt, "confirm")
    add(isReporter && canReopen(report, settings), "reopen")
    return actions
  }
  if (handles(report, user)) {
    const waiting = ["PENDING", "NEEDS_MORE_INFO"].includes(status)
    add(isOpen && report.isDanger && Boolean(report.alertedAt) && !report.alertAnsweredAt, "answer-alert")
    add(can.canVerifyReports && (waiting || status === "REJECTED"), "verify")
    add(can.canVerifyReports && status === "PENDING", "request-info")
    add(can.canVerifyReports && (waiting || status === "VERIFIED"), "reject")
    add(can.canAssignReports && isAccepted, "assign")
    add(can.canAssignReports && isOpen, "reassign")
    add(can.canUpdateReportStatus && isAccepted && !isHeld, "resolve", "hold")
    add(can.canUpdateReportStatus && isHeld, "resume")
    add(can.canUpdateReportStatus && status === "RESOLVED", "reopen")
    add(can.canVerifyReports && isOpen, "merge")
    add(can.canVerifyReports, "edit")
    add(can.canUpdateReportStatus && (isAccepted || status === "RESOLVED"), "cost")
    add(can.canDeleteReports && !report._count.joined, "delete")
  }
  if (report.assignedToWorkerId === user.id && can.canUpdateReportStatus) {
    add(status === "VERIFIED" && !isHeld, "start")
    add(status === "IN_PROGRESS" && !isHeld, "progress", "resolve")
    add(isAccepted && !isHeld, "hold")
    add(isHeld, "resume")
    add(isAccepted, "hand-back")
    add(isAccepted || status === "RESOLVED", "cost")
  }
  if (isReporter) {
    add(status === "NEEDS_MORE_INFO", "provide-info")
    add(status === "RESOLVED" && !report.confirmedAt, "confirm")
    add(canReopen(report, settings), "reopen")
    add(status === "PENDING" && !report._count.joined, "withdraw")
  }
  add(!isReporter && user.role === "CITIZEN" && isPublic(report) && status !== "RESOLVED", "support")
  return actions
}

import { notFound } from "../../lib/errors.js"
import prisma from "../../lib/prisma.js"
import { included, isPublic } from "./reports.present.js"

export const scopeFor = (user) => {
  if (user.role === "ADMIN") return {}
  if (user.role === "OFFICER") {
    return { OR: [{ assignedToId: user.id }, ...(user.regionId ? [{ regionId: user.regionId }] : [])] }
  }
  if (user.role === "WORKER") return { assignedToWorkerId: user.id }
  return { reporterId: user.id }
}

export const handles = (report, user) =>
  user.role === "ADMIN" ||
  (user.role === "OFFICER" &&
    (report.assignedToId === user.id || (Boolean(user.regionId) && report.regionId === user.regionId)))

export const loadReport = async (id, user) => {
  const report = await prisma.report.findUnique({ where: { id }, include: included(user.id) })
  const isInvolved =
    report && (report.reporterId === user.id || report.assignedToWorkerId === user.id || handles(report, user))
  if (!isInvolved && !(report && isPublic(report))) throw notFound("This report")
  return { report, isInvolved }
}

export const actionsFor = (report, user, can, settings) => {
  const { status } = report
  const actions = []
  const add = (when, ...names) => when && actions.push(...names)
  const isReporter = report.reporterId === user.id
  const isWorker = report.assignedToWorkerId === user.id

  if (handles(report, user)) {
    const waiting = ["PENDING", "NEEDS_MORE_INFO"].includes(status)
    add(can.canVerifyReports && (waiting || status === "REJECTED"), "verify")
    add(can.canVerifyReports && status === "PENDING", "request-info")
    add(can.canVerifyReports && (waiting || status === "VERIFIED"), "reject")
    add(can.canAssignReports && ["VERIFIED", "IN_PROGRESS"].includes(status), "assign")
    add(can.canUpdateReportStatus && ["VERIFIED", "IN_PROGRESS"].includes(status), "resolve")
    add(can.canUpdateReportStatus && status === "RESOLVED", "reopen")
    add(can.canVerifyReports, "edit")
    add(user.role === "ADMIN" && !["RESOLVED", "REJECTED"].includes(status), "reassign")
    add(can.canDeleteReports, "delete")
  }
  if (isWorker && can.canUpdateReportStatus) {
    add(status === "VERIFIED", "start")
    add(status === "IN_PROGRESS", "progress")
    add(status === "IN_PROGRESS" && !actions.includes("resolve"), "resolve")
  }
  if (isReporter) {
    const reopenUntil = report.resolvedAt && report.resolvedAt.getTime() + settings.reopenDays * 86_400_000
    add(status === "NEEDS_MORE_INFO", "provide-info")
    add(status === "RESOLVED" && !report.confirmedAt, "confirm")
    add(status === "RESOLVED" && !report.confirmedAt && reopenUntil > Date.now() && !actions.includes("reopen"), "reopen")
    add(status === "PENDING", "withdraw")
  }
  add(!isReporter && user.role === "CITIZEN" && isPublic(report) && status !== "RESOLVED", "support")
  return actions
}

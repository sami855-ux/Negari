import prisma from "../../lib/prisma.js"
import { record } from "../../services/activity.js"
import { notify } from "../../services/notify.js"
import { findAdmins } from "../../services/people.js"
import { getSettings } from "../../services/settings.js"
import { TEXTS } from "../../services/texts.js"
import { openReports } from "../users/users.service.js"
import { raiseUnanswered } from "./reports.alerts.js"
import { HOUR, addEvent, meta, refresh, target } from "./reports.move.js"
import { findColleague } from "./reports.routing.js"

export const answerLateAlerts = async () => raiseUnanswered(await getSettings())

export const escalateOverdue = async () => {
  const late = await prisma.report.findMany({
    where: { ...openReports, heldAt: null, dueAt: { lt: new Date() }, escalatedAt: null },
    take: 200,
  })
  if (!late.length) return 0
  const admins = await findAdmins()
  for (const report of late) {
    const { count } = await prisma.report.updateMany({ where: { id: report.id, escalatedAt: null }, data: { escalatedAt: new Date() } })
    if (!count) continue
    await addEvent(report.id, "ESCALATED", null)
    await record(null, "REPORT_ESCALATED", target(report), `"${report.title}" is past its due time`)
    await notify([report.assignedToId, ...admins], { type: "OVERDUE", title: "Report is overdue", message: report.title, metadata: meta(report) })
  }
  return late.length
}

/** A new report that nobody opens goes to a colleague first, then to the team lead and the administrators. */
export const passOnWaiting = async () => {
  const { passOnHours } = await getSettings()
  const waiting = await prisma.report.findMany({
    where: { status: "PENDING", mergedIntoId: null, escalationLevel: { lt: 2 }, handedAt: { lt: new Date(Date.now() - passOnHours * HOUR) } },
    include: { team: { select: { leadId: true } } },
    take: 200,
  })
  for (const report of waiting) {
    const colleague = report.escalationLevel === 0 ? await findColleague(report) : null
    const { count } = await prisma.report.updateMany({
      where: { id: report.id, status: "PENDING", escalationLevel: report.escalationLevel, handedAt: report.handedAt },
      data: { handedAt: new Date(), escalationLevel: colleague ? 1 : 2, ...(colleague && { assignedToId: colleague }) },
    })
    if (!count) continue
    if (colleague) {
      const { username } = await prisma.user.findUnique({ where: { id: colleague }, select: { username: true } })
      await addEvent(report.id, "MOVED", null, { label: username })
      await record(null, "REPORT_ASSIGNED", target(report), `Passed "${report.title}" on to ${username} after ${passOnHours} hours`)
      await notify(colleague, { type: "ASSIGNED_TO_YOU", title: "Passed on to you", message: `Nobody opened "${report.title}" yet`, metadata: meta(report) })
      refresh({ ...report, alertTo: [colleague] })
    } else {
      await addEvent(report.id, "ESCALATED", null)
      await record(null, "REPORT_ESCALATED", target(report), `Nobody has looked at "${report.title}" yet`)
      await notify([report.team?.leadId, ...(await findAdmins())], { type: "OVERDUE", title: "A report is still waiting", message: report.title, metadata: meta(report) })
    }
  }
  return waiting.length
}

/** Asks the person holding a job once the date they named has come. */
export const remindHeld = async () => {
  const held = await prisma.report.findMany({
    where: { ...openReports, heldAt: { not: null }, holdUntil: { lt: new Date() }, holdRemindedAt: null },
    take: 200,
  })
  for (const report of held) {
    await prisma.report.update({ where: { id: report.id }, data: { holdRemindedAt: new Date() } })
    await notify(report.assignedToWorkerId ?? report.assignedToId, { type: "WORK_TO_COMPLETE", title: TEXTS.goOn.title, message: report.title, metadata: meta(report) })
  }
  return held.length
}

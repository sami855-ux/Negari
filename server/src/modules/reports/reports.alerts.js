import env from "../../config/env.js"
import prisma from "../../lib/prisma.js"
import { emitTo } from "../../realtime/socket.js"
import { notify } from "../../services/notify.js"
import { findEveryoneNear, findOnCall, withDeputies } from "../../services/people.js"
import { sendSms } from "../../services/sms.js"
import { TEXTS } from "../../services/texts.js"
import { addEvent, meta } from "./reports.move.js"
import { codeOf } from "./reports.present.js"

const tell = async (report, userIds) => {
  await notify(userIds, { type: "DANGER", title: TEXTS.danger.title, message: report.title, metadata: meta(report) })
  userIds.forEach((userId) => emitTo(userId, "alert", { id: report.id }))
  if (!env.has.sms) return
  const people = await prisma.user.findMany({ where: { id: { in: userIds }, phone: { not: null } }, select: { phone: true } })
  const place = report.location?.address ?? report.location?.region
  const text = `Negari alert ${codeOf(report.number)}: ${report.title.slice(0, 60)}${place ? `, ${place.slice(0, 40)}` : ""}. ${env.FRONTEND_URL}/app/reports/${report.id}`
  await Promise.all(people.map(({ phone }) => sendSms(phone, text)))
}

/** Someone could get hurt. Whoever is on call hears about it right away. */
export const raiseAlert = async (report) => {
  const people = await withDeputies(await findOnCall(report))
  const { count } = await prisma.report.updateMany({
    where: { id: report.id, alertedAt: null },
    data: { isDanger: true, alertedAt: new Date(), alertTo: people },
  })
  if (!count) return
  await addEvent(report.id, "ALERTED", null)
  await tell(report, people)
}

export const raiseUnanswered = async ({ alertMinutes }) => {
  const reports = await prisma.report.findMany({
    where: {
      isDanger: true,
      alertAnsweredAt: null,
      alertRaisedAt: null,
      mergedIntoId: null,
      alertedAt: { lt: new Date(Date.now() - alertMinutes * 60_000) },
      status: { in: ["PENDING", "NEEDS_MORE_INFO"] },
    },
    include: { location: true },
    take: 100,
  })
  for (const report of reports) {
    const people = [...new Set([...report.alertTo, ...(await findEveryoneNear(report))])]
    const { count } = await prisma.report.updateMany({
      where: { id: report.id, alertRaisedAt: null, alertAnsweredAt: null },
      data: { alertRaisedAt: new Date(), alertTo: people },
    })
    if (count) await tell(report, people)
  }
  return reports.length
}

export const listAlerts = async (user) => {
  const rows = await prisma.report.findMany({
    where: {
      isDanger: true,
      alertAnsweredAt: null,
      mergedIntoId: null,
      status: { in: ["PENDING", "NEEDS_MORE_INFO"] },
      ...(user.role !== "ADMIN" && { alertTo: { has: user.id } }),
    },
    select: { id: true, number: true, title: true, alertedAt: true, alertRaisedAt: true, location: { select: { address: true, region: true } } },
    orderBy: { alertedAt: "asc" },
    take: 20,
  })
  return rows.map(({ number, location, alertRaisedAt, ...row }) => ({
    ...row,
    code: codeOf(number),
    place: location.address ?? location.region,
    isRaised: Boolean(alertRaisedAt),
  }))
}

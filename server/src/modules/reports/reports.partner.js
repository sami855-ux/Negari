import { Prisma } from "@prisma/client"
import env from "../../config/env.js"
import { conflict, notFound } from "../../lib/errors.js"
import prisma from "../../lib/prisma.js"
import { randomToken, sha256 } from "../../lib/tokens.js"
import { sendPartnerRequest } from "../../services/mailer.js"
import { sendSms } from "../../services/sms.js"
import { TEXTS } from "../../services/texts.js"
import { apply, release } from "./reports.move.js"
import { codeOf, included } from "./reports.present.js"

/** A partner has no account here. They get a private link that only opens this one report. */
export const sendToPartner = (report, team, note, user) => {
  const token = randomToken()
  const link = `${env.FRONTEND_URL}/partner/${token}`
  const code = codeOf(report.number)
  return {
    link,
    data: {
      ...release(report),
      teamId: team.id,
      status: "VERIFIED",
      verifiedAt: report.verifiedAt ?? new Date(),
      assignedToWorkerId: null,
      assignedAt: null,
      inProgressAt: null,
      partner: { sentAt: new Date() },
      partnerToken: sha256(token),
      ...(!report.assignedToId && user.role === "OFFICER" && { assignedToId: user.id }),
    },
    event: "SENT_TO_PARTNER",
    label: team.name,
    note,
    after: () => {
      if (team.email) sendPartnerRequest(team, { code, title: report.title, note, link })
      if (team.phone) sendSms(team.phone, `Negari ${code}: ${report.title.slice(0, 80)}. Please answer here: ${link}`)
    },
    activity: ["REPORT_ASSIGNED", `Sent "${report.title}" to ${team.name}`],
    notices: [
      [report.reporterId, { type: "ASSIGNED_WORKER", title: TEXTS.workerChosen.title, message: TEXTS.workerChosen.message(report.title) }],
      [report.assignedToWorkerId, { type: "STATUS_UPDATED", title: TEXTS.taskMoved.title, message: report.title }],
    ],
  }
}

const load = async (token) => {
  const report = await prisma.report.findUnique({ where: { partnerToken: sha256(token) }, include: included() })
  if (!report?.partner || !report.team) throw notFound("This link")
  return report
}

export const getForPartner = async (token) => {
  const report = await load(token)
  const events = await prisma.reportEvent.findMany({
    where: { reportId: report.id, OR: [{ actorId: null, label: report.team.name }, { type: "SENT_TO_PARTNER" }] },
    orderBy: { createdAt: "asc" },
  })
  return {
    code: codeOf(report.number),
    title: report.title,
    description: report.description,
    images: report.imageUrls,
    video: report.videoUrl,
    severity: report.severity,
    status: report.status,
    category: report.category,
    location: {
      latitude: report.location.latitude,
      longitude: report.location.longitude,
      address: report.location.address,
      area: report.location.region,
    },
    createdAt: report.createdAt,
    dueAt: report.dueAt,
    team: report.team.name,
    officer: report.assignedTo?.username ?? null,
    ...report.partner,
    trail: events.map(({ id, type, note, images, createdAt }) => ({ id, type, note, images, createdAt })),
  }
}

const step = async (token, statuses, build) => {
  const report = await load(token)
  if (!statuses.includes(report.status)) throw conflict("This report has moved on. Refresh to see it.", "STEP_CLOSED")
  await apply(report, null, { label: report.team.name, ...(await build(report)) })
  return report
}

export const accept = async (token, { reference, promisedAt }) => {
  await step(token, ["VERIFIED", "IN_PROGRESS"], (report) => ({
    data: {
      status: "IN_PROGRESS",
      inProgressAt: report.inProgressAt ?? new Date(),
      partner: { ...report.partner, acceptedAt: report.partner.acceptedAt ?? new Date(), reference: reference ?? null, promisedAt: promisedAt ?? null },
    },
    event: report.partner.acceptedAt ? null : "PARTNER_ACCEPTED",
    notices: report.partner.acceptedAt
      ? []
      : [
          [report.reporterId, { type: "STATUS_UPDATED", title: TEXTS.started.title, message: report.title }],
          [report.assignedToId, { type: "STATUS_UPDATED", title: `${report.team.name} accepted`, message: report.title }],
        ],
  }))
  return getForPartner(token)
}

export const update = async (token, { note }, images) => {
  await step(token, ["IN_PROGRESS"], (report) => ({
    data: { updatedAt: new Date() },
    event: "PROGRESS",
    note,
    images,
    notices: [[[report.reporterId, report.assignedToId], { type: "STATUS_UPDATED", title: { ...TEXTS.progress.title, en: `Update from ${report.team.name}` }, message: note }]],
  }))
  return getForPartner(token)
}

export const complete = async (token, build) => {
  await step(token, ["VERIFIED", "IN_PROGRESS"], build)
  return getForPartner(token)
}

export const decline = async (token, { note }) => {
  await step(token, ["VERIFIED", "IN_PROGRESS"], (report) => ({
    data: { status: "VERIFIED", inProgressAt: null, teamId: null, partner: Prisma.DbNull, partnerToken: null },
    event: "PARTNER_DECLINED",
    note,
    notices: [[report.assignedToId, { type: "ASSIGNED_TO_YOU", title: `${report.team.name} can't do this`, message: note }]],
  }))
}

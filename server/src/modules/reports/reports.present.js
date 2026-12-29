import { person } from "../users/users.service.js"

export const codeOf = (number) => `NG-${String(number).padStart(5, "0")}`
export const numberOf = (code) => Number(/^(?:NG-?)?0*(\d{1,9})$/i.exec(code.trim())?.[1] ?? 0)

export const PUBLIC_STATUSES = ["VERIFIED", "IN_PROGRESS", "RESOLVED"]
export const isPublic = (report) => report.isPublic !== false && !report.mergedIntoId && PUBLIC_STATUSES.includes(report.status)
export const visible = { isPublic: { not: false }, mergedIntoId: null, status: { in: PUBLIC_STATUSES } }

/** Steps inside the office. Residents don't see them. */
export const STAFF_EVENTS = ["ALERTED", "ESCALATED", "MOVED", "HANDED_BACK", "PARTNER_DECLINED"]

export const included = (userId) => ({
  location: true,
  category: { select: { id: true, name: true, icon: true, color: true } },
  region: { select: { id: true, name: true } },
  reporter: { select: person },
  assignedTo: { select: person },
  assignedToWorker: { select: person },
  team: { select: { id: true, name: true, kind: true } },
  alertAnsweredBy: { select: person },
  mergedInto: { select: { id: true, number: true, title: true } },
  feedback: true,
  supports: { where: { userId: userId ?? "" }, select: { userId: true } },
  _count: { select: { supports: true, comments: true, joined: true } },
})

export const isOverdue = (report) =>
  Boolean(report.dueAt) && !report.heldAt && report.dueAt < new Date() && !["RESOLVED", "REJECTED"].includes(report.status)

/** The same rule for lists and numbers. */
export const lateReports = () => ({ dueAt: { lt: new Date() }, heldAt: null, mergedIntoId: null, status: { notIn: ["RESOLVED", "REJECTED"] } })

export const isStaff = (user) => user?.role === "OFFICER" || user?.role === "ADMIN"

export const present = (report, viewer) => {
  const isMine = Boolean(viewer) && report.reporterId === viewer.id
  const isInvolved = isMine || isStaff(viewer) || (Boolean(viewer) && report.assignedToWorkerId === viewer.id)
  const shared = {
    id: report.id,
    code: codeOf(report.number),
    title: report.title,
    description: report.description,
    status: report.status,
    severity: report.severity,
    images: report.imageUrls,
    video: report.videoUrl,
    resolutionImages: report.resolutionImages,
    resolutionNote: report.resolutionNote,
    location: report.location && {
      latitude: report.location.latitude,
      longitude: report.location.longitude,
      address: report.location.address,
      city: report.location.city,
      area: report.location.region,
    },
    category: report.category,
    region: report.region,
    createdAt: report.createdAt,
    resolvedAt: report.resolvedAt,
    supportCount: report._count?.supports ?? 0,
    joinedCount: report._count?.joined ?? 0,
    hold: report.heldAt && { since: report.heldAt, reason: report.holdReason, until: report.holdUntil },
    isSupported: Boolean(report.supports?.length),
    isMine,
  }
  if (!isInvolved) return shared
  const isTeam = !isMine || isStaff(viewer)
  return {
    ...shared,
    hold: shared.hold && { ...shared.hold, note: report.holdNote },
    channel: report.channel ?? "APP",
    isApproximate: Boolean(report.isApproximate),
    isDanger: Boolean(report.isDanger),
    alert: report.alertedAt ? { at: report.alertedAt, answeredAt: report.alertAnsweredAt, answeredBy: report.alertAnsweredBy ?? null } : null,
    joinedTo: report.mergedInto ? { id: report.mergedInto.id, code: codeOf(report.mergedInto.number), title: report.mergedInto.title } : null,
    team: report.team ?? null,
    partner: report.partner ? { name: report.team?.name ?? null, ...report.partner } : null,
    escalationLevel: report.escalationLevel ?? 0,
    proof: isTeam ? (report.proof ?? null) : report.proof?.place === "AT" ? { place: "AT" } : null,
    isAnonymous: report.isAnonymous,
    isPublic: report.isPublic !== false,
    reporter: report.isAnonymous && !isMine ? null : report.reporter,
    officer: report.assignedTo,
    worker: report.assignedToWorker,
    tags: report.tags,
    dueAt: report.dueAt,
    isOverdue: isOverdue(report),
    escalatedAt: report.escalatedAt,
    rejectionReason: report.rejectionReason,
    confirmedAt: report.confirmedAt,
    reopenCount: report.reopenCount,
    commentCount: report._count?.comments ?? 0,
    feedback: report.feedback && {
      id: report.feedback.id,
      rating: report.feedback.rating,
      comment: report.feedback.comment,
      reply: report.feedback.reply,
      repliedAt: report.feedback.repliedAt,
      createdAt: report.feedback.createdAt,
    },
    ...(isStaff(viewer) && { triage: report.triage, spamScore: report.spamScore, toxicityScore: report.toxicityScore }),
  }
}

export const presentEvent = (event, report, viewer) => {
  const hidden = report.isAnonymous && event.actorId === report.reporterId && event.actorId !== viewer?.id
  return {
    id: event.id,
    type: event.type,
    role: event.actorRole,
    actor: hidden ? null : event.actor,
    label: event.label,
    note: event.note,
    images: event.images,
    createdAt: event.createdAt,
  }
}

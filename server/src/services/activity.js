import prisma from "../lib/prisma.js"

const ROLES = { CITIZEN: "USER", WORKER: "WORKER", OFFICER: "OFFICIAL", ADMIN: "ADMIN" }

export const record = (actor, action, target, description, meta, db = prisma) =>
  db.activityLog.create({
    data: {
      actorId: actor?.id ?? null,
      actorName: actor?.username ?? "Negari",
      actorRole: actor ? ROLES[actor.role] : "SYSTEM",
      action,
      targetType: target.type,
      targetId: target.id ?? null,
      targetLabel: target.label ?? null,
      description,
      meta,
    },
  })

import logger from "../lib/logger.js"
import prisma from "../lib/prisma.js"

export const LOG_ROLES = { CITIZEN: "USER", WORKER: "WORKER", OFFICER: "OFFICIAL", ADMIN: "ADMIN", SYSTEM: "SYSTEM" }

/** What it describes has already happened, so a problem here must not make it look failed. */
export const record = (actor, action, target, description, meta) =>
  prisma.activityLog
    .create({
      data: {
        actorId: actor?.id ?? null,
        actorName: actor?.username ?? "Negari",
        actorRole: LOG_ROLES[actor?.role ?? "SYSTEM"],
        action,
        targetType: target.type,
        targetId: target.id ?? null,
        targetLabel: target.label ?? null,
        description,
        meta,
      },
    })
    .catch((error) => logger.error({ err: error, action }, "The activity log misses an entry"))

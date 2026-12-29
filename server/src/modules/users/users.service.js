import { conflict, forbidden, notFound } from "../../lib/errors.js"
import prisma from "../../lib/prisma.js"
import { removeFiles } from "../../lib/storage.js"
import { signOutEverywhere } from "../../realtime/socket.js"
import { record } from "../../services/activity.js"
import { sendInvite } from "../../services/mailer.js"
import { createPasswordLink } from "../auth/auth.service.js"

export const person = { id: true, username: true, profilePicture: true, role: true }
export const OPEN = ["PENDING", "NEEDS_MORE_INFO", "VERIFIED", "IN_PROGRESS"]
const ROLE_NAMES = { CITIZEN: "citizen", WORKER: "worker", OFFICER: "officer", ADMIN: "administrator" }

export const listed = {
  ...person,
  email: true,
  isActive: true,
  isVerified: true,
  isOnline: true,
  lastSeen: true,
  createdAt: true,
  region: { select: { id: true, name: true } },
  _count: { select: { reportsSubmitted: true, reportsAssignedToMe: true, reportsAssignedToWorker: true } },
}

const openWork = (user) =>
  prisma.report.count({
    where: { status: { in: OPEN }, OR: [{ assignedToId: user.id }, { assignedToWorkerId: user.id }] },
  })

const otherAdmins = (user) => prisma.user.count({ where: { role: "ADMIN", isActive: true, id: { not: user.id } } })

const keepAnAdmin = async (user) => {
  if (user.role === "ADMIN" && !(await otherAdmins(user))) {
    throw conflict("This is the only administrator. Add another one first.", "LAST_ADMIN")
  }
}

const handOver = async (user) => {
  const open = await openWork(user)
  if (open) {
    throw conflict(`Hand over ${open === 1 ? "1 open report" : `${open} open reports`} to someone else first.`, "HAS_OPEN_WORK")
  }
}

// Reports stay for the neighborhood. Everything that points to the person goes.
export const closeAccount = async (user, actor) => {
  await keepAnAdmin(user)
  await handOver(user)
  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: {
        username: "Former member",
        email: null,
        password: null,
        googleId: null,
        telegramId: null,
        profilePicture: null,
        regionId: null,
        resetPasswordToken: null,
        resetPasswordExpire: null,
        isActive: false,
        isOnline: false,
        deletedAt: new Date(),
        tokenVersion: { increment: 1 },
      },
    }),
    prisma.deviceToken.deleteMany({ where: { userId: user.id } }),
    prisma.notification.deleteMany({ where: { recipientId: user.id } }),
    prisma.activityLog.updateMany({ where: { actorId: user.id }, data: { actorName: "Former member" } }),
  ])
  removeFiles([user.profilePicture])
  signOutEverywhere(user.id)
  await record(actor.id === user.id ? null : actor, "USER_DELETED", { type: "USER", id: user.id }, `Closed a ${ROLE_NAMES[user.role]} account`)
}

export const invite = async ({ username, email, role, regionId }, actor) => {
  if (await prisma.user.findUnique({ where: { email } })) {
    throw conflict("Someone already uses this email. Change their role instead.", "EMAIL_TAKEN")
  }
  const user = await prisma.user.create({ data: { username, email, role, regionId }, select: listed })
  await sendInvite(user, await createPasswordLink(user.id, 3 * 24 * 60), ROLE_NAMES[role])
  await record(actor, "USER_INVITED", { type: "USER", id: user.id, label: username }, `Invited ${username} as ${ROLE_NAMES[role]}`)
  return user
}

export const updateUser = async (userId, changes, actor, can) => {
  const user = await prisma.user.findUnique({ where: { id: userId } })
  if (!user || user.deletedAt) throw notFound("This person")
  const changesRole = changes.role && changes.role !== user.role
  const changesAccess = changes.isActive !== undefined && changes.isActive !== user.isActive
  if (changesRole && !can.canAssignUserRoles) throw forbidden("Your role can't change roles")
  if (changesAccess && !can.canSuspendUsers) throw forbidden("Your role can't pause accounts")
  if (changesRole || changes.isActive === false) {
    await keepAnAdmin(user)
    await handOver(user)
  }

  const label = user.username
  const updated = await prisma.user.update({
    where: { id: userId },
    data: { ...changes, ...((changesRole || changesAccess) && { tokenVersion: { increment: 1 } }) },
    select: listed,
  })
  if (changesRole || changesAccess) signOutEverywhere(userId)

  const target = { type: "USER", id: userId, label }
  if (changesRole) {
    await record(actor, "ROLE_CHANGED", target, `Changed ${label} from ${ROLE_NAMES[user.role]} to ${ROLE_NAMES[changes.role]}`)
  }
  if (changesAccess) {
    await record(actor, changes.isActive ? "USER_RESTORED" : "USER_BANNED", target, `${changes.isActive ? "Restored" : "Paused"} the account of ${label}`)
  }
  if (!changesRole && !changesAccess) await record(actor, "USER_UPDATED", target, `Updated ${label}`)
  return updated
}

export const contactFilter = async (user) => {
  if (user.role === "ADMIN") return {}
  if (user.role === "WORKER") return { role: { in: ["ADMIN", "OFFICER"] } }
  if (user.role === "OFFICER") {
    return {
      OR: [
        { role: { in: ["ADMIN", "OFFICER", "WORKER"] } },
        { reportsSubmitted: { some: { assignedToId: user.id, isAnonymous: false } } },
      ],
    }
  }
  return { reportsAssignedToMe: { some: { reporterId: user.id, isAnonymous: false } } }
}

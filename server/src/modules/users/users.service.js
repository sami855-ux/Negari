import { badRequest, conflict, forbidden, notFound, unavailable } from "../../lib/errors.js"
import { byContact, isPhone } from "../../lib/phone.js"
import prisma from "../../lib/prisma.js"
import { removeFiles } from "../../lib/storage.js"
import { signOutEverywhere } from "../../realtime/socket.js"
import { record } from "../../services/activity.js"
import env from "../../config/env.js"
import { sendInvite } from "../../services/mailer.js"
import { sendSms } from "../../services/sms.js"
import { createPasswordLink } from "../auth/auth.service.js"

export const person = { id: true, username: true, profilePicture: true, role: true }
export const OPEN = ["PENDING", "NEEDS_MORE_INFO", "VERIFIED", "IN_PROGRESS"]
export const openReports = { status: { in: OPEN }, mergedIntoId: null }
const ROLE_NAMES = { CITIZEN: "citizen", WORKER: "worker", OFFICER: "officer", ADMIN: "administrator" }

export const listed = {
  ...person,
  email: true,
  phone: true,
  isActive: true,
  isVerified: true,
  isOnline: true,
  lastSeen: true,
  createdAt: true,
  region: { select: { id: true, name: true } },
  team: { select: { id: true, name: true } },
  awayFrom: true,
  awayUntil: true,
  deputy: { select: person },
  _count: {
    select: {
      reportsSubmitted: true,
      reportsAssignedToMe: { where: { mergedIntoId: null } },
      reportsAssignedToWorker: { where: { mergedIntoId: null } },
    },
  },
}

const openWork = (user) =>
  prisma.report.count({
    where: { ...openReports, OR: [{ assignedToId: user.id }, { assignedToWorkerId: user.id }] },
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
        phone: null,
        password: null,
        googleId: null,
        telegramId: null,
        profilePicture: null,
        regionId: null,
        teamId: null,
        awayFrom: null,
        awayUntil: null,
        deputyId: null,
        resetPasswordToken: null,
        resetPasswordExpire: null,
        isActive: false,
        isOnline: false,
        deletedAt: new Date(),
        tokenVersion: { increment: 1 },
      },
    }),
    prisma.user.updateMany({ where: { deputyId: user.id }, data: { deputyId: null } }),
    prisma.team.updateMany({ where: { leadId: user.id }, data: { leadId: null } }),
    prisma.shift.deleteMany({ where: { userId: user.id } }),
    prisma.botSession.deleteMany({ where: { id: { in: [`SMS:${user.phone}`, `TELEGRAM:${user.telegramId}`] } } }),
    prisma.deviceToken.deleteMany({ where: { userId: user.id } }),
    prisma.notification.deleteMany({ where: { recipientId: user.id } }),
    prisma.activityLog.updateMany({ where: { actorId: user.id }, data: { actorName: "Former member" } }),
  ])
  removeFiles([user.profilePicture])
  signOutEverywhere(user.id)
  await record(actor.id === user.id ? null : actor, "USER_DELETED", { type: "USER", id: user.id }, `Closed a ${ROLE_NAMES[user.role]} account`)
}

export const invite = async ({ username, contact, role, regionId, teamId }, actor) => {
  if (isPhone(contact) && !env.has.sms) throw unavailable("Phone numbers are not set up on this server yet. Use an email address.")
  if (await prisma.user.findUnique({ where: byContact(contact) })) {
    throw conflict(`Someone already uses this ${isPhone(contact) ? "phone number" : "email"}. Change their role instead.`, "CONTACT_TAKEN")
  }
  const user = await prisma.user.create({ data: { username, ...byContact(contact), role, regionId, teamId }, select: listed })
  const token = await createPasswordLink(user.id, 3 * 24 * 60)
  if (isPhone(contact)) await sendSms(contact, `${username}, you are now ${ROLE_NAMES[role]} in Negari. Set your password within 3 days: ${env.FRONTEND_URL}/reset-password/${token}?welcome=1`)
  else await sendInvite(user, token, ROLE_NAMES[role])
  await record(actor, "USER_INVITED", { type: "USER", id: user.id, label: username }, `Invited ${username} as ${ROLE_NAMES[role]}`)
  return user
}

export const checkDeputy = async (userId, deputyId) => {
  if (!deputyId) return
  const deputy = await prisma.user.findFirst({ where: { id: deputyId, role: { in: ["OFFICER", "ADMIN"] }, isActive: true, deletedAt: null } })
  if (!deputy || deputyId === userId) throw badRequest("Choose another officer to stand in", "BAD_DEPUTY")
}

export const updateUser = async (userId, changes, actor, can) => {
  const user = await prisma.user.findUnique({ where: { id: userId } })
  if (!user || user.deletedAt) throw notFound("This person")
  const changesRole = changes.role && changes.role !== user.role
  const changesAccess = changes.isActive !== undefined && changes.isActive !== user.isActive
  if (changesRole && !can.canAssignUserRoles) throw forbidden("Your role can't change roles")
  if (changesAccess && !can.canSuspendUsers) throw forbidden("Your role can't pause accounts")
  await checkDeputy(userId, changes.deputyId)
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

import { Server } from "socket.io"
import env from "../config/env.js"
import prisma from "../lib/prisma.js"
import { readToken } from "../lib/tokens.js"

let io
const connections = new Map()

const room = (userId) => `user:${userId}`

export const emitTo = (userId, event, payload) => io?.to(room(userId)).emit(event, payload)
export const isOnline = (userId) => connections.has(userId)

export const signOutEverywhere = (userId) => io?.in(room(userId)).disconnectSockets(true)

const contactsOf = async (userId) => {
  const rows = await prisma.conversation.findMany({
    where: { OR: [{ participantAId: userId }, { participantBId: userId }] },
    select: { participantAId: true, participantBId: true },
  })
  return rows.map((row) => (row.participantAId === userId ? row.participantBId : row.participantAId))
}

const setPresence = async (userId, online) => {
  const lastSeen = new Date()
  await prisma.user.updateMany({ where: { id: userId }, data: online ? { isOnline: true } : { isOnline: false, lastSeen } })
  for (const contact of await contactsOf(userId)) emitTo(contact, "presence", { userId, isOnline: online, lastSeen })
}

export const startRealtime = async (server) => {
  await prisma.user.updateMany({ where: { isOnline: true }, data: { isOnline: false } })
  io = new Server(server, { cors: { origin: env.origins, credentials: true } })

  io.use(async (socket, next) => {
    const payload = readToken(socket.handshake.auth?.token, ["session", "socket"])
    const user =
      payload && (await prisma.user.findUnique({ where: { id: payload.sub }, select: { id: true, isActive: true, tokenVersion: true } }))
    if (!user?.isActive || user.tokenVersion !== payload.v) return next(new Error("UNAUTHORIZED"))
    socket.data.userId = user.id
    next()
  })

  io.on("connection", (socket) => {
    const { userId } = socket.data
    socket.join(room(userId))
    const count = (connections.get(userId) ?? 0) + 1
    connections.set(userId, count)
    if (count === 1) setPresence(userId, true).catch(() => {})

    socket.on("typing", async (to) => {
      const contacts = await contactsOf(userId).catch(() => [])
      if (contacts.includes(to)) emitTo(to, "typing", { userId })
    })
    socket.on("disconnect", () => {
      const left = connections.get(userId) - 1
      if (left > 0) return connections.set(userId, left)
      connections.delete(userId)
      setPresence(userId, false).catch(() => {})
    })
  })

  return io
}

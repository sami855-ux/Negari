import env from "../config/env.js"
import logger from "../lib/logger.js"
import prisma from "../lib/prisma.js"
import { emitTo } from "../realtime/socket.js"

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send"

const push = async (userIds, { title, message, metadata }) => {
  if (env.NODE_ENV === "test") return
  const devices = await prisma.deviceToken.findMany({ where: { userId: { in: userIds } } })
  for (let i = 0; i < devices.length; i += 100) {
    const batch = devices.slice(i, i + 100)
    const response = await fetch(EXPO_PUSH_URL, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(env.EXPO_ACCESS_TOKEN && { authorization: `Bearer ${env.EXPO_ACCESS_TOKEN}` }),
      },
      body: JSON.stringify(batch.map(({ token }) => ({ to: token, title, body: message, data: metadata, sound: "default" }))),
    })
    const { data = [] } = await response.json()
    const gone = batch.filter((_, index) => data[index]?.details?.error === "DeviceNotRegistered")
    if (gone.length) await prisma.deviceToken.deleteMany({ where: { token: { in: gone.map(({ token }) => token) } } })
  }
}

export const presentNotification = ({ metadata, ...row }) => {
  const { title = "Negari", ...link } = metadata ?? {}
  return { ...row, title, metadata: link }
}

export const notify = async (recipients, { type, title = "Negari", message, metadata = {}, from }) => {
  const userIds = [...new Set([recipients].flat())].filter((userId) => userId && userId !== from?.id)
  if (!userIds.length) return
  const rows = await prisma.notification.createManyAndReturn({
    data: userIds.map((recipientId) => ({ recipientId, type, message, metadata: { title, ...metadata }, createdById: from?.id })),
  })
  rows.forEach((row) => emitTo(row.recipientId, "notification", presentNotification(row)))
  push(userIds, { title, message, metadata }).catch((error) => logger.warn({ err: error }, "Push message could not be sent"))
}

import env from "../config/env.js"
import logger from "../lib/logger.js"
import prisma from "../lib/prisma.js"
import { emitTo } from "../realtime/socket.js"
import { withDeputies } from "./people.js"
import { inLanguage } from "./texts.js"

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send"

const push = async (notices) => {
  if (env.NODE_ENV === "test") return
  const devices = await prisma.deviceToken.findMany({ where: { userId: { in: notices.map(({ recipientId }) => recipientId) } } })
  const noticeOf = Object.fromEntries(notices.map((notice) => [notice.recipientId, notice]))
  for (let i = 0; i < devices.length; i += 100) {
    const batch = devices.slice(i, i + 100)
    const response = await fetch(EXPO_PUSH_URL, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(env.EXPO_ACCESS_TOKEN && { authorization: `Bearer ${env.EXPO_ACCESS_TOKEN}` }),
      },
      body: JSON.stringify(
        batch.map(({ token, userId }) => {
          const { id, type, title, message, metadata } = noticeOf[userId]
          const isAlert = type === "DANGER"
          return {
            to: token,
            title,
            body: message,
            data: { ...metadata, noticeId: id },
            sound: "default",
            priority: isAlert ? "high" : "default",
            channelId: isAlert ? "alerts" : "default",
          }
        })
      ),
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

const deliver = async (recipients, { type, title = "Negari", message, metadata = {}, from }) => {
  const wanted = [...new Set([recipients].flat())].filter(Boolean)
  if (!wanted.length) return
  const userIds = (await withDeputies(wanted)).filter((userId) => userId !== from?.id)
  const people = await prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, locale: true } })
  const rows = await prisma.notification.createManyAndReturn({
    data: people.map(({ id, locale }) => ({
      recipientId: id,
      type,
      message: inLanguage(message, locale),
      metadata: { title: inLanguage(title, locale), ...metadata },
      createdById: from?.id,
    })),
  })
  const notices = rows.map(presentNotification)
  notices.forEach((notice) => emitTo(notice.recipientId, "notification", notice))
  push(notices).catch((error) => logger.warn({ err: error }, "Push message could not be sent"))
}

/** Title and message are plain text, or an object with one text per language. A problem here never fails the step itself. */
export const notify = (recipients, notice) =>
  deliver(recipients, notice).catch((error) => logger.error({ err: error }, "A notification could not be stored"))

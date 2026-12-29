import env from "../../config/env.js"
import logger from "../../lib/logger.js"
import { sha256 } from "../../lib/tokens.js"

const MB = 1024 * 1024
let name = null

export const telegramName = () => name
export const telegramSecret = () => sha256(`telegram:${env.TELEGRAM_BOT_TOKEN}:${env.JWT_SECRET}`)

const call = async (method, body = {}) => {
  const response = await fetch(`${env.TELEGRAM_API_URL}/bot${env.TELEGRAM_BOT_TOKEN}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  })
  const { ok, result, description } = await response.json()
  if (!ok) throw new Error(`Telegram refused ${method}: ${description}`)
  return result
}

export const sendTelegram = (chatId, { text, askLocation, choices }) =>
  call("sendMessage", {
    chat_id: chatId,
    text,
    reply_markup:
      askLocation || choices
        ? {
            keyboard: [...(askLocation ? [[{ text: askLocation, request_location: true }]] : []), ...(choices ?? []).map((row) => row.map((label) => ({ text: label })))],
            resize_keyboard: true,
            one_time_keyboard: true,
          }
        : { remove_keyboard: true },
  })

export const readPicture = async (fileId) => {
  const file = await call("getFile", { file_id: fileId })
  if (file.file_size > 12 * MB) throw new Error("This picture is too large")
  const response = await fetch(`${env.TELEGRAM_API_URL}/file/bot${env.TELEGRAM_BOT_TOKEN}/${file.file_path}`, { signal: AbortSignal.timeout(30_000) })
  if (!response.ok) throw new Error("The picture could not be loaded")
  return Buffer.from(await response.arrayBuffer())
}

/** Tells Telegram where to deliver messages. It only delivers to public https addresses. */
export const startTelegram = async () => {
  if (!env.has.telegram) return
  try {
    name = (await call("getMe")).username
    if (!env.publicUrl.startsWith("https://")) return
    await call("setWebhook", {
      url: `${env.publicUrl}/api/bots/telegram`,
      secret_token: telegramSecret(),
      allowed_updates: ["message"],
      max_connections: 1,
    })
    logger.info(`Reports also arrive through Telegram: @${name}`)
  } catch (error) {
    logger.error({ err: error }, "The Telegram bot could not be started")
  }
}

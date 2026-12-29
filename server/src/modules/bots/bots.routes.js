import crypto from "node:crypto"
import express, { Router } from "express"
import env from "../../config/env.js"
import { forbidden, notFound } from "../../lib/errors.js"
import logger from "../../lib/logger.js"
import { toPhone } from "../../lib/phone.js"
import prisma from "../../lib/prisma.js"
import { botLimit } from "../../middleware/limits.js"
import { talk } from "./conversation.js"
import { sendTo } from "./tell.js"
import { readPicture, telegramSecret } from "./telegram.js"

const router = Router()

const isSame = (given, expected) => {
  const [a, b] = [given, expected].map((value) => crypto.createHash("sha256").update(String(value ?? "")).digest())
  return crypto.timingSafeEqual(a, b)
}

// Gateways send a message again when an answer takes too long. Each one only counts once.
const isNew = async (id) => (await prisma.sentRequest.createMany({ data: { id, status: 200 }, skipDuplicates: true })).count > 0

const answer = async (message) => {
  try {
    const reply = await talk(message)
    if (reply) await sendTo(message.channel, message.address, reply)
  } catch (error) {
    logger.error({ err: error, channel: message.channel }, "A message could not be answered")
  }
}

const isFromTwilio = (req) => {
  const url = `${env.publicUrl}${req.originalUrl}`
  const text = Object.keys(req.body).sort().reduce((all, key) => all + key + req.body[key], url)
  const expected = crypto.createHmac("sha1", env.TWILIO_AUTH_TOKEN).update(Buffer.from(text, "utf8")).digest("base64")
  return isSame(req.get("x-twilio-signature"), expected)
}

/** Any SMS gateway can deliver here. The secret in the address shows that it is the right one. */
router.post("/sms/:secret", express.urlencoded({ extended: false, limit: "50kb" }), botLimit, async (req, res) => {
  if (!env.has.sms || !env.SMS_WEBHOOK_SECRET || !isSame(req.params.secret, env.SMS_WEBHOOK_SECRET)) throw notFound("This page")
  if (env.smsProvider === "twilio" && !isFromTwilio(req)) throw forbidden("This message is not signed", "BAD_SIGNATURE")
  const body = req.body ?? {}
  const address = toPhone(body.From ?? body.from ?? body.sender ?? body.msisdn)
  const text = String(body.Body ?? body.text ?? body.message ?? "").slice(0, 3000)
  const messageId = body.MessageSid ?? body.id ?? body.message_id
  if (address && text.trim() && (!messageId || (await isNew(`sms:${messageId}`)))) await answer({ channel: "SMS", address, text })
  if (env.smsProvider === "twilio") return res.type("text/xml").send("<Response></Response>")
  res.json({ data: { received: true } })
})

router.post("/telegram", async (req, res) => {
  if (!env.has.telegram || !isSame(req.get("x-telegram-bot-api-secret-token"), telegramSecret())) throw notFound("This page")
  const { update_id: updateId, message } = req.body ?? {}
  const isForUs = message?.chat?.type === "private" && message.from && (await isNew(`telegram:${updateId}`))
  if (!isForUs) return res.json({ data: { received: true } })
  const largest = message.photo?.at(-1)
  await answer({
    channel: "TELEGRAM",
    address: String(message.from.id),
    name: [message.from.first_name, message.from.last_name].filter(Boolean).join(" ").slice(0, 60),
    locale: message.from.language_code,
    text: message.text ?? message.caption ?? "",
    picture: largest && (() => readPicture(largest.file_id)),
    location: message.location && { latitude: message.location.latitude, longitude: message.location.longitude },
    isAlbum: Boolean(message.media_group_id),
  })
  // Answering last keeps the messages of one person in order.
  res.json({ data: { received: true } })
})

export default router

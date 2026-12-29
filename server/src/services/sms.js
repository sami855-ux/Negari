import env from "../config/env.js"
import logger from "../lib/logger.js"

const PROVIDERS = {
  afromessage: (to, message) => ({
    url: "https://api.afromessage.com/api/send",
    headers: { authorization: `Bearer ${env.AFROMESSAGE_TOKEN}`, "content-type": "application/json" },
    body: JSON.stringify({ to, message, from: env.AFROMESSAGE_IDENTIFIER_ID, sender: env.SMS_FROM }),
    isSent: ({ acknowledge }) => acknowledge === "success",
  }),
  africastalking: (to, message) => ({
    url: "https://api.africastalking.com/version1/messaging",
    headers: { apikey: env.AFRICASTALKING_API_KEY, accept: "application/json" },
    body: new URLSearchParams({ username: env.AFRICASTALKING_USERNAME, to, message, bulkSMSMode: "1", ...(env.SMS_FROM && { from: env.SMS_FROM }) }),
    isSent: ({ SMSMessageData }) => SMSMessageData?.Recipients?.some(({ statusCode }) => statusCode >= 100 && statusCode < 200),
  }),
  twilio: (to, message) => ({
    url: `https://api.twilio.com/2010-04-01/Accounts/${env.TWILIO_ACCOUNT_SID}/Messages.json`,
    headers: { authorization: `Basic ${Buffer.from(`${env.TWILIO_ACCOUNT_SID}:${env.TWILIO_AUTH_TOKEN}`).toString("base64")}` },
    body: new URLSearchParams({ To: to, From: env.SMS_FROM, Body: message }),
    isSent: ({ sid }) => Boolean(sid),
  }),
}

export const smsOutbox = []

export const sendSms = async (to, text) => {
  if (env.NODE_ENV === "test" && !env.SMS_API_URL) return void smsOutbox.push({ to, text })
  if (!env.smsProvider) return logger.info({ to, text }, "SMS is not set up, so this message was only logged")
  const { url, headers, body, isSent } = PROVIDERS[env.smsProvider](to, text)
  try {
    const response = await fetch(env.SMS_API_URL ?? url, { method: "POST", headers, body, signal: AbortSignal.timeout(15_000) })
    const answer = await response.json().catch(() => ({}))
    if (!response.ok || !isSent(answer)) logger.error({ status: response.status, answer }, "An SMS could not be sent")
  } catch (error) {
    logger.error({ err: error }, "An SMS could not be sent")
  }
}

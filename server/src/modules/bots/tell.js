import env from "../../config/env.js"
import logger from "../../lib/logger.js"
import prisma from "../../lib/prisma.js"
import { sendSms } from "../../services/sms.js"
import { codeOf } from "../reports/reports.present.js"
import { SAY } from "./bots.texts.js"
import { sendTelegram } from "./telegram.js"

export const sendTo = (channel, address, message) =>
  channel === "SMS" ? sendSms(address, message.text) : sendTelegram(address, message)

const RATINGS = [["1", "2", "3", "4", "5"]]
const EVENTS = {
  VERIFIED: { say: "verified", telegramOnly: true },
  STARTED: { say: "started", telegramOnly: true },
  PARTNER_ACCEPTED: { say: "started", telegramOnly: true },
  HELD: { say: "held", telegramOnly: true },
  INFO_REQUESTED: { say: "infoNeeded", step: "INFO", isPersonal: true },
  REJECTED: { say: "declined" },
  RESOLVED: { say: "fixed", step: "RATE", choices: { en: [...RATINGS, ["NO"]], am: [...RATINGS, ["አይ"]] } },
  MERGED: { say: "joined", needsNote: true },
}

/** People who report by SMS or Telegram hear the news there, and can answer right away. */
export const tellReporter = async (report, event, note) => {
  const plan = EVENTS[event]
  if (!plan || report.channel === "APP" || (plan.needsNote && !note) || (plan.isPersonal && report.mergedIntoId)) return
  if (report.channel === "SMS" ? plan.telegramOnly || !env.has.sms : !env.has.telegram) return
  try {
    const user = await prisma.user.findUnique({ where: { id: report.reporterId } })
    const address = report.channel === "SMS" ? user.phone : user.telegramId
    // Someone who has an account by now reads the news in the app.
    if (!address || !user.isActive || (report.channel === "SMS" && user.password)) return
    if (plan.step) {
      const session = { step: plan.step, data: { reportId: report.id, code: codeOf(report.number) } }
      const id = `${report.channel}:${address}`
      await prisma.botSession.upsert({ where: { id }, create: { id, ...session }, update: session })
    }
    const locale = user.locale === "am" ? "am" : "en"
    await sendTo(report.channel, address, { text: SAY[plan.say][locale](codeOf(report.number), note), choices: plan.choices?.[locale] })
  } catch (error) {
    logger.error({ err: error, report: report.id }, "A resident could not be told by SMS or Telegram")
  }
}

import { HttpError } from "../../lib/errors.js"
import { centerOf } from "../../lib/geo.js"
import logger from "../../lib/logger.js"
import prisma from "../../lib/prisma.js"
import { removeFiles, saveImage } from "../../lib/storage.js"
import { permissionsFor } from "../../services/permissions.js"
import { getSettings } from "../../services/settings.js"
import { codeOf, numberOf } from "../reports/reports.present.js"
import { confirm, createReport, provideInfo, reopen } from "../reports/reports.service.js"
import { SAY, statusLine } from "./bots.texts.js"

const DAY = 86_400_000
const REPORTS_A_DAY = 20
// The middle of Addis Ababa, for a city that has not drawn its areas yet.
const CITY = { latitude: 9.0108, longitude: 38.7613 }

const HELLO = /^(\/start|\/help|start|help|hi|hello|info|\?|እርዳታ|ሰላም|ጀምር)[.!\s]*$/iu
const CANCEL = /^(\/cancel|cancel|stop|ሰርዝ|አቁም)\s*$/iu
const NO = /^(no|not fixed|nope|አይ|አይደለም|አልተስተካከለም)[.!\s]*$/iu
const CODE = /^(NG-?\s?\d{1,9})(?:[\s,.:]+(.+))?$/iu

const findPerson = async (channel, address, name, locale) => {
  const key = channel === "SMS" ? { phone: address } : { telegramId: address }
  const known = await prisma.user.findUnique({ where: key })
  if (known) return known
  return prisma.user.create({
    data: { ...key, username: name || `Resident ${address.slice(-4)}`, locale, isVerified: channel === "TELEGRAM" },
  })
}

const languageOf = (text, fallback) => (/[\u1200-\u137f]/.test(text) ? "am" : /[a-z]{3}/i.test(text) ? "en" : fallback === "am" ? "am" : "en")

const titleOf = (description) => {
  const first = description.split(/[.!?\n።፡፡]/u)[0].trim()
  const start = first.length >= 4 ? first : description
  return start.length <= 70 ? start : `${start.slice(0, 67).replace(/\s+\S*$/u, "")}…`
}

const listRegions = () => prisma.region.findMany({ select: { id: true, name: true, polygon: true }, orderBy: { name: "asc" }, take: 20 })
const isNamedIn = (text) => {
  const plain = text.toLowerCase()
  return ({ name }) => new RegExp(`(^|[^\\p{L}])${name.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "u").test(plain)
}

/** Reads one message and returns the answer, or nothing when none is needed. */
export const talk = async ({ channel, address, name, text = "", picture, location, locale: given, isAlbum }) => {
  const message = text.trim()
  const user = await findPerson(channel, address, name, languageOf(message, given))
  if (!user.isActive) return null
  const locale = languageOf(message, user.locale)
  if (locale !== user.locale && !user.password) await prisma.user.update({ where: { id: user.id }, data: { locale } })
  const say = (key, ...values) => (typeof SAY[key][locale] === "function" ? SAY[key][locale](...values) : SAY[key][locale])
  if (user.role !== "CITIZEN") return { text: say("staff") }

  const id = `${channel}:${address}`
  const session = await prisma.botSession.findUnique({ where: { id } })
  const save = (step, data = {}) => prisma.botSession.upsert({ where: { id }, create: { id, step, data }, update: { step, data } })
  const settings = await getSettings()
  const can = await permissionsFor(user.role)
  const { step = null, data = {} } = session ?? {}

  if (HELLO.test(message)) {
    await save(null)
    const numbers = settings.emergencyNumbers.map(({ label, number }) => `${label} ${number}`).join(", ")
    return { text: say("hello", numbers ? say("danger", numbers) : "") }
  }
  if (CANCEL.test(message)) {
    removeFiles(data.images ?? [])
    await save(null)
    return { text: say("cancelled") }
  }

  const answerTo = async (reportId, code, words, current) => {
    try {
      if (current === "RATE" && /^[1-5]$/.test(words)) {
        await confirm(reportId, { rating: Number(words) }, user, can)
        await save(null)
        return { text: say("rated") }
      }
      if (current === "RATE" && NO.test(words)) {
        await save("WHY", { reportId, code })
        return { text: say("whatIsWrong") }
      }
      if (current === "WHY" && words.length >= 3) {
        await reopen(reportId, { note: words.slice(0, 1000) }, user, can)
        await save(null)
        return { text: say("reopened", code) }
      }
      if (current === "INFO" && (words.length >= 3 || picture)) {
        const images = picture ? [await saveImage({ buffer: await picture() }, "proof")] : []
        await provideInfo(reportId, { note: words.slice(0, 1000) || "Photo" }, images, user, can)
        await save(null)
        return { text: say("answered") }
      }
    } catch (error) {
      if (!(error instanceof HttpError)) throw error
      await save(null)
      return { text: say("closed", code) }
    }
    return null
  }

  const [, code, rest] = CODE.exec(message) ?? []
  if (code) {
    const report = await prisma.report.findUnique({ where: { number: numberOf(code.replace(/\s/g, "")) } })
    if (!report) return { text: say("unknownCode", code.toUpperCase()) }
    const answer = rest && report.reporterId === user.id && report.status === "RESOLVED" && (await answerTo(report.id, codeOf(report.number), rest.trim(), "RATE"))
    return answer || { text: statusLine(report, locale) }
  }
  if (["RATE", "WHY", "INFO"].includes(step)) {
    const answer = await answerTo(data.reportId, data.code, message, step)
    if (answer) return answer
  }

  const isDraft = ["DESCRIBE", "PLACE"].includes(step) && session.updatedAt > new Date(Date.now() - DAY)
  const draft = isDraft ? { ...data, images: data.images ?? [] } : { images: [] }
  if (picture && draft.images.length < 5) {
    try {
      draft.images.push(await saveImage({ buffer: await picture() }, "reports"))
    } catch (error) {
      logger.warn({ err: error }, "A picture from Telegram could not be read")
      if (!message) return { text: say("badPhoto") }
    }
  }
  if (location) draft.location = location

  const regions = await listRegions()
  if (message) {
    if (step === "PLACE" && isDraft) {
      const chosen = regions[Number(message) - 1] ?? regions.find(isNamedIn(message))
      if (chosen) draft.region = chosen.id
      else if (message.length >= 10) draft.description = `${draft.description}\n${message}`
    } else draft.description = [draft.description, message].filter(Boolean).join(" ")
  }
  if (draft.description?.length > 3000) draft.description = draft.description.slice(0, 3000)

  if (!draft.description || draft.description.length < 10) {
    await save("DESCRIBE", draft)
    if (isAlbum && isDraft && !message) return null
    return { text: picture && draft.images.length ? `${say("photoSaved")} ${say("tellMore")}` : say("tellMore") }
  }
  if (channel === "SMS") draft.region ??= regions.find(isNamedIn(draft.description))?.id
  const area = regions.find((region) => region.id === draft.region)
  if (!draft.location && !area && regions.length) {
    await save("PLACE", draft)
    if (isAlbum && isDraft && !message) return null
    if (channel === "TELEGRAM") {
      return { text: say("sendPlace"), askLocation: say("locationButton"), choices: regions.length <= 6 ? regions.map(({ name: label }) => [label]) : undefined }
    }
    return { text: say("choosePlace", regions.map((region, index) => `${index + 1} ${region.name}`).join("\n")) }
  }

  const today = await prisma.report.count({ where: { reporterId: user.id, createdAt: { gt: new Date(Date.now() - DAY) } } })
  if (today >= REPORTS_A_DAY) return { text: say("tooMany") }
  const report = await createReport(
    {
      ...(draft.location ?? (area && centerOf(area.polygon)) ?? CITY),
      title: titleOf(draft.description),
      description: draft.description,
      isUrgent: false,
      isAnonymous: false,
      tags: [],
      area: area?.name,
      channel,
      isApproximate: !draft.location,
    },
    { images: draft.images, video: null },
    user
  )
  await save(null)
  return { text: say("thanks", codeOf(report.number)) }
}

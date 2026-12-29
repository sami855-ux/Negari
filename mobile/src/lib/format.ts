import { ETHIOPIAN_MONTHS, toEthiopian } from "./ethiopian"
import { type Key, getLocale, isKey, t } from "./i18n"
import type { HoldReason, Report, Role, Spot, TrailEvent } from "./types"

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
const two = (value: number) => String(value).padStart(2, "0")

/** Amharic uses the Ethiopian calendar. The 24 hour clock keeps the time clear in both languages. */
export const date = (input: string | Date) => {
  const value = new Date(input)
  if (getLocale() === "am") {
    const { year, month, day } = toEthiopian(value)
    return `${ETHIOPIAN_MONTHS[month - 1]} ${day}, ${year}`
  }
  return `${value.getDate()} ${MONTHS[value.getMonth()]} ${value.getFullYear()}`
}

export const clock = (input: string | Date) => {
  const value = new Date(input)
  return `${two(value.getHours())}:${two(value.getMinutes())}`
}

export const dateTime = (input: string | Date) => `${date(input).replace(/,? \d{4}$/, "")}, ${clock(input)}`

const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const
export const weekday = (input: string | Date) => t(`day.${DAYS[new Date(input).getDay()]}`)

/** The day and month apart, for a day that looks torn off a calendar. */
export const dayParts = (input: string | Date) => {
  const [first, second] = date(input).replace(/,? \d{4}$/, "").split(" ")
  return getLocale() === "am" ? { month: first, day: second } : { month: second, day: first }
}

export const dayOf = (input: string | Date) => `${weekday(input)}, ${date(input).replace(/,? \d{4}$/, "")}`
const dayAndTime = (input: string | Date) => `${dayOf(input)}, ${clock(input)}`
export const span = (from: string, to: string) =>
  t("time.span", { from: dayAndTime(from), to: new Date(from).toDateString() === new Date(to).toDateString() ? clock(to) : dayAndTime(to) })

const grouped = (amount: number) => {
  const [whole, part] = String(Math.round(amount * 100) / 100).split(".")
  return whole.replace(/\B(?=(\d{3})+$)/g, ",") + (part ? `.${part.padEnd(2, "0")}` : "")
}
export const number = grouped
export const money = (amount: number) => t("cost.birr", { amount: grouped(amount) })

/** People write 1,250.50 and 1 250 for the same kind of thing. */
export const amountOf = (text: string) => {
  const value = Number(text.replace(/[\s,]/g, ""))
  return text.trim() && Number.isFinite(value) && value >= 0 ? value : null
}

export const ago = (input: string | Date) => {
  const minutes = Math.floor((Date.now() - new Date(input).getTime()) / 60_000)
  if (minutes < 1) return t("time.now")
  if (minutes < 60) return t("time.minutes", { n: minutes })
  if (minutes < 1440) return t("time.hours", { n: Math.floor(minutes / 60) })
  const days = Math.floor(minutes / 1440)
  if (days === 1) return t("time.yesterday")
  return days < 30 ? t("time.days", { n: days }) : date(input)
}

export const distance = (meters: number) => (meters < 1000 ? `${meters} m` : `${(meters / 1000).toFixed(1)} km`)

export const metersBetween = (one: Spot, other: Spot) => {
  const rad = Math.PI / 180
  const a =
    Math.sin(((other.latitude - one.latitude) * rad) / 2) ** 2 +
    Math.cos(one.latitude * rad) * Math.cos(other.latitude * rad) * Math.sin(((other.longitude - one.longitude) * rad) / 2) ** 2
  return Math.round(12_742_000 * Math.asin(Math.sqrt(a)))
}

export const place = ({ location, region }: Pick<Report, "location" | "region">) =>
  [location.address, location.area ?? region?.name].filter(Boolean).join(", ") || location.city || t("place.pinned")

/** The categories Negari comes with have a translation. Those an administrator adds keep the name they were given. */
export const categoryName = ({ name }: { name: string }) => {
  const key = `kind.${name}`
  return isKey(key) ? t(key) : name
}

export const firstName = (name: string) => name.trim().split(/\s+/)[0]

/** What happened, with the name or reason that belongs to it. */
export const eventTitle = ({ type, label }: Pick<TrailEvent, "type" | "label">) => {
  const named = `event.${type}.named`
  if (!label || !isKey(named)) return t(`event.${type}`)
  return t(named, { name: type === "HELD" ? t(`hold.${label as HoldReason}`) : label })
}

export type Step = { key: Key; role: Role; state: "done" | "now" | "next" }

const STEPS: [Key, Role][] = [
  ["step.reported", "CITIZEN"],
  ["step.verified", "OFFICER"],
  ["step.assigned", "OFFICER"],
  ["step.started", "WORKER"],
  ["step.fixed", "WORKER"],
  ["step.confirmed", "CITIZEN"],
]

export const trailSteps = (report: Pick<Report, "status" | "worker" | "confirmedAt">): Step[] => {
  const done = {
    PENDING: 1,
    NEEDS_MORE_INFO: 1,
    REJECTED: 1,
    VERIFIED: report.worker ? 3 : 2,
    IN_PROGRESS: 4,
    RESOLVED: report.confirmedAt ? 6 : 5,
  }[report.status]
  return STEPS.map(([key, role], index) => ({ key, role, state: index < done - 1 ? "done" : index === done - 1 ? "now" : "next" }))
}

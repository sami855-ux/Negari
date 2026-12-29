import { ETHIOPIAN_MONTHS, toEthiopian } from "./ethiopian"
import { type Key, getLocale, isKey, t } from "./i18n"
import type { Report, Role } from "./types"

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

export const place = ({ location, region }: Pick<Report, "location" | "region">) =>
  [location.address, location.area ?? region?.name].filter(Boolean).join(", ") || location.city || t("place.pinned")

/** The categories Negari comes with have a translation. Those an administrator adds keep the name they were given. */
export const categoryName = ({ name }: { name: string }) => {
  const key = `kind.${name}`
  return isKey(key) ? t(key) : name
}

export const firstName = (name: string) => name.trim().split(/\s+/)[0]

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

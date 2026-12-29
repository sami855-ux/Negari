import env from "../config/env.js"

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
const clock = new Intl.DateTimeFormat("en-GB", {
  timeZone: env.TIME_ZONE,
  hourCycle: "h23",
  weekday: "short",
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
})

export const localTime = (date = new Date()) => {
  const parts = Object.fromEntries(clock.formatToParts(date).map(({ type, value }) => [type, value]))
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    dayOfMonth: Number(parts.day),
    day: WEEKDAYS.indexOf(parts.weekday),
    minutes: Number(parts.hour) * 60 + Number(parts.minute),
  }
}

/** The moment a clock on the wall in the city shows this date and time. */
export const fromLocal = (year, month, day, minutes = 0) => {
  const guess = Date.UTC(year, month - 1, day, 0, minutes)
  const shown = localTime(new Date(guess))
  const seen = Date.UTC(shown.year, shown.month - 1, shown.dayOfMonth, 0, shown.minutes)
  return new Date(guess - (seen - guess))
}

export const formatLocal = (date, locale = "en") =>
  new Intl.DateTimeFormat(locale === "am" ? "am-ET" : "en-GB", {
    timeZone: env.TIME_ZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date)

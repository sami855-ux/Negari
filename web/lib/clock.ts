const TIME_ZONE = process.env.NEXT_PUBLIC_TIME_ZONE || "Africa/Addis_Ababa"

/** Every time on the site is the time in the city, wherever the page is made or read. */
export const inCity = (options: Intl.DateTimeFormatOptions) => {
  const format = new Intl.DateTimeFormat("en", { timeZone: TIME_ZONE, ...options })
  return (value: string | Date) => format.format(new Date(value))
}

const parts = new Intl.DateTimeFormat("sv-SE", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })

/** The value a date and time field expects: 2026-07-08T14:30 */
export const toField = (value: string | Date) => parts.format(new Date(value)).replace(" ", "T")
export const toDay = (value: string | Date) => toField(value).slice(0, 10)

/** The moment the clocks in the city show what stands in the field. */
export const fromField = (field: string) => {
  const guess = new Date(`${field}Z`)
  const shown = new Date(`${toField(guess)}Z`)
  return new Date(guess.getTime() * 2 - shown.getTime())
}

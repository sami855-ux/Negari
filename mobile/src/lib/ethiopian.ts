export const ETHIOPIAN_MONTHS = ["መስከረም", "ጥቅምት", "ኅዳር", "ታኅሣሥ", "ጥር", "የካቲት", "መጋቢት", "ሚያዝያ", "ግንቦት", "ሰኔ", "ሐምሌ", "ነሐሴ", "ጳጉሜን"]

const DAY = 86_400_000
// Days between 1 Meskerem of year 0 in the Ethiopian calendar and 1 January 1970.
const EPOCH = 716_732
const FOUR_YEARS = 1461

export const toEthiopian = (value: Date) => {
  const days = Date.UTC(value.getFullYear(), value.getMonth(), value.getDate()) / DAY + EPOCH
  const cycle = Math.floor(days / FOUR_YEARS)
  const rest = days - cycle * FOUR_YEARS
  const isLeapDay = rest === FOUR_YEARS - 1
  const dayOfYear = isLeapDay ? 365 : rest % 365
  return {
    year: cycle * 4 + (isLeapDay ? 3 : Math.floor(rest / 365)),
    month: Math.floor(dayOfYear / 30) + 1,
    day: (dayOfYear % 30) + 1,
  }
}

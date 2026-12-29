import { dayOf } from "./format"
import { t } from "./i18n"
import type { Me } from "./types"

export const awayNote = ({ until }: { until: string | null }) => (until ? t("do.awayUntil", { date: dayOf(until) }) : t("do.away"))

export const awayLine = (away: Me["away"]) => {
  if (!away) return t("away.here")
  const until = away.until && dayOf(away.until)
  if (away.isNow) return until ? t("away.nowUntil", { until }) : t("away.now")
  const from = dayOf(away.from)
  return until ? t("away.fromUntil", { from, until }) : t("away.from", { from })
}

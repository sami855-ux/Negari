import { pinFill, tones } from "@/lib/theme"
import { TILES } from "@/lib/tiles"
import type { Plan, Report, Spot } from "@/lib/types"

export type Point = Spot & { key: string; fill: string }
export type Area = Spot & { key: string; radius: number }
export type Focus = Spot & { zoom?: number; animate?: boolean }
export type MapProps = {
  points?: Point[]
  /** Planned work covers a circle, not a point. */
  areas?: Area[]
  chosen?: string | null
  onChoose?: (key: string | null) => void
  /** With this the map lets someone mark a place. */
  onPlace?: (spot: Spot) => void
  place?: Spot | null
  me?: Spot | null
  focus?: Focus | null
  interactive?: boolean
}

export const pointOf = ({ id, status, location }: Pick<Report, "id" | "status" | "location">): Point => ({
  key: id,
  latitude: location.latitude,
  longitude: location.longitude,
  fill: pinFill(status),
})

export const areaOf = ({ id, latitude, longitude, radius }: Plan): Area => ({ key: id, latitude, longitude, radius })

export const stateOf = ({ points = [], areas = [], chosen = null, onPlace, place = null, me = null, focus = null, interactive = true }: MapProps) => ({
  mode: onPlace ? "pick" : "look",
  tiles: TILES,
  fill: tones.CITIZEN.base,
  points,
  areas,
  chosen,
  place,
  me,
  focus,
  interactive,
})

type Told = { type: "ready" } | { type: "press"; key: string | null } | ({ type: "place" } & Spot)

export const hear = (text: string, { onChoose, onPlace }: MapProps, onReady: () => void) => {
  let told: Told
  try {
    told = JSON.parse(text)
  } catch {
    return
  }
  if (told.type === "ready") onReady()
  if (told.type === "press") onChoose?.(told.key)
  if (told.type === "place") onPlace?.({ latitude: told.latitude, longitude: told.longitude })
}

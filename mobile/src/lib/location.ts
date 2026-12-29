import * as Location from "expo-location"
import { Platform } from "react-native"
import type { Key } from "./i18n"
import type { Position, Spot } from "./types"

export class LocationError extends Error {
  text: Key
  constructor(text: Key) {
    super(text)
    this.text = text
  }
}

const spotOf = ({ coords }: Location.LocationObject): Position => ({ latitude: coords.latitude, longitude: coords.longitude, accuracy: Math.round(coords.accuracy ?? 200) })
const giveUp = (ms: number) => new Promise<null>((resolve) => setTimeout(() => resolve(null), ms))

export const findMe = async (): Promise<Position> => {
  const { granted } = await Location.requestForegroundPermissionsAsync()
  if (!granted) throw new LocationError("location.denied")
  if (!(await Location.hasServicesEnabledAsync())) throw new LocationError("location.off")
  const exact = await Promise.race([Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }).catch(() => null), giveUp(12_000)])
  const found = exact ?? (await Location.getLastKnownPositionAsync({ maxAge: 5 * 60_000 }).catch(() => null))
  if (!found) throw new LocationError("location.failed")
  return spotOf(found)
}

/** Where the phone was last seen, but only if someone already allowed it. */
export const lastSpot = async (): Promise<Spot | null> => {
  const { granted } = await Location.getForegroundPermissionsAsync().catch(() => ({ granted: false }))
  if (!granted) return null
  const found = await Location.getLastKnownPositionAsync().catch(() => null)
  return found && spotOf(found)
}

export const describe = async (spot: Spot) => {
  if (Platform.OS === "web") return null
  const [found] = await Location.reverseGeocodeAsync(spot).catch(() => [])
  if (!found) return null
  const street = found.street && found.streetNumber ? `${found.street} ${found.streetNumber}` : (found.street ?? found.name)
  return { address: street && !/^[A-Z0-9]{4}\+/.test(street) ? street : "", city: found.city ?? "", area: found.subregion ?? found.district ?? "" }
}

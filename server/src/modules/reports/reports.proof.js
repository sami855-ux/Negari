import { distanceMeters } from "../../lib/geo.js"
import { readPhoto } from "../../lib/photo-place.js"

const FIVE_MINUTES = 300_000

/** Compares where and when the photos were taken with the place of the report and the start of the work. */
export const checkProof = async (report, photos, { latitude, longitude, accuracy = 0 }, { proofRadius }) => {
  if (!photos.length) return null
  const tags = await Promise.all(photos.map(({ buffer }) => readPhoto(buffer)))
  const fromPhotos = tags.filter(({ place }) => place).map(({ place }) => ({ place, slack: 0, source: "PHOTO" }))
  const fromPhone = latitude !== undefined && longitude !== undefined ? [{ place: { latitude, longitude }, slack: Math.min(accuracy, 200), source: "PHONE" }] : []
  const [best] = (fromPhotos.length ? fromPhotos : fromPhone)
    .map(({ place, slack, source }) => ({ source, distance: Math.round(Math.max(0, distanceMeters(place, report.location) - slack)) }))
    .sort((a, b) => a.distance - b.distance)
  const taken = tags.map(({ takenAt }) => takenAt).filter(Boolean).sort((a, b) => b - a)[0] ?? null
  const isKnown = best && !report.isApproximate
  return {
    place: isKnown ? (best.distance <= proofRadius ? "AT" : "FAR") : "UNKNOWN",
    distance: isKnown ? best.distance : null,
    source: isKnown ? best.source : null,
    takenAt: taken,
    isOld: Boolean(taken && report.inProgressAt && taken.getTime() < report.inProgressAt.getTime() - FIVE_MINUTES),
  }
}

import readExif from "exif-reader"
import sharp from "sharp"
import { fromLocal } from "./time.js"

const toDegrees = ([degrees, minutes = 0, seconds = 0], direction) =>
  (degrees + minutes / 60 + seconds / 3600) * (/[SW]/i.test(direction) ? -1 : 1)

/** Cameras write down where and when a photo was taken. This reads it before the photo is cleaned. */
export const readPhoto = async (buffer) => {
  try {
    const { exif } = await sharp(buffer).metadata()
    if (!exif) return {}
    const { GPSInfo: gps, Photo: photo } = readExif(exif)
    const place =
      gps?.GPSLatitude?.length && gps.GPSLongitude?.length
        ? { latitude: toDegrees(gps.GPSLatitude, gps.GPSLatitudeRef), longitude: toDegrees(gps.GPSLongitude, gps.GPSLongitudeRef) }
        : null
    const taken = photo?.DateTimeOriginal
    return {
      place: place && Number.isFinite(place.latitude + place.longitude) && (place.latitude || place.longitude) ? place : null,
      // The camera stores its own wall clock without a time zone.
      takenAt:
        taken instanceof Date && !Number.isNaN(taken.getTime())
          ? fromLocal(taken.getUTCFullYear(), taken.getUTCMonth() + 1, taken.getUTCDate(), taken.getUTCHours() * 60 + taken.getUTCMinutes())
          : null,
    }
  } catch {
    return {}
  }
}

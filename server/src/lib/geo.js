const toRad = (degrees) => (degrees * Math.PI) / 180

export const distanceMeters = (a, b) => {
  const dLat = toRad(b.latitude - a.latitude)
  const dLng = toRad(b.longitude - a.longitude)
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLng / 2) ** 2
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h))
}

export const boundingBox = ({ latitude, longitude }, meters) => {
  const dLat = meters / 111_320
  const dLng = meters / (111_320 * Math.max(Math.cos(toRad(latitude)), 0.01))
  return {
    latitude: { gte: latitude - dLat, lte: latitude + dLat },
    longitude: { gte: longitude - dLng, lte: longitude + dLng },
  }
}

const ring = (polygon) => polygon?.coordinates?.[0] ?? []

export const isInside = ({ latitude, longitude }, polygon) => {
  const points = ring(polygon)
  let inside = false
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [xi, yi] = points[i]
    const [xj, yj] = points[j]
    if (yi > latitude !== yj > latitude && longitude < ((xj - xi) * (latitude - yi)) / (yj - yi) + xi) {
      inside = !inside
    }
  }
  return inside
}

export const centerOf = (polygon) => {
  const points = ring(polygon)
  if (!points.length) return null
  const sum = points.reduce(([x, y], [px, py]) => [x + px, y + py], [0, 0])
  return { longitude: sum[0] / points.length, latitude: sum[1] / points.length }
}

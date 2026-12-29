import type { Spot } from "./types"

export const TILES = process.env.EXPO_PUBLIC_TILE_URL || "https://tile.openstreetmap.org/{z}/{x}/{y}.png"

/** The map pictures that fill a box of this size, with the place in its middle. */
export const tilesAround = ({ latitude, longitude }: Spot, { width, height, zoom, size }: { width: number; height: number; zoom: number; size: number }) => {
  const count = 2 ** zoom
  const angle = (latitude * Math.PI) / 180
  const x = ((longitude + 180) / 360) * count
  const y = ((1 - Math.log(Math.tan(angle) + 1 / Math.cos(angle)) / Math.PI) / 2) * count
  const across = width / 2 / size
  const down = height / 2 / size
  const tiles = []
  for (let row = Math.floor(y - down); row <= Math.floor(y + down); row++) {
    for (let column = Math.floor(x - across); column <= Math.floor(x + across); column++) {
      if (row < 0 || row >= count) continue
      const wrapped = ((column % count) + count) % count
      tiles.push({
        url: TILES.replace("{z}", String(zoom)).replace("{x}", String(wrapped)).replace("{y}", String(row)),
        left: width / 2 + (column - x) * size,
        top: height / 2 + (row - y) * size,
      })
    }
  }
  return tiles
}

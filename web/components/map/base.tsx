"use client"

import clsx from "clsx"
import L from "leaflet"
import { type ReactNode, useEffect } from "react"
import { MapContainer, TileLayer, useMap } from "react-leaflet"

export type Spot = { latitude: number; longitude: number }
export const ADDIS: [number, number] = [9.0108, 38.7613]

const TILES = process.env.NEXT_PUBLIC_TILE_URL || "https://tile.openstreetmap.org/{z}/{x}/{y}.png"

export const dot = (color: string, size = 20, className = "") =>
  L.divIcon({ className, iconSize: [size, size], html: `<span class="pin" style="width:${size}px;height:${size}px;background:${color}"></span>` })

// Leaflet measures its box once, so it has to hear about later changes.
const KeepSize = () => {
  const map = useMap()
  useEffect(() => {
    const observer = new ResizeObserver(() => map.invalidateSize())
    observer.observe(map.getContainer())
    return () => observer.disconnect()
  }, [map])
  return null
}

export const BaseMap = ({
  center = ADDIS,
  zoom = 13,
  className,
  children,
  scroll = true,
}: {
  center?: [number, number]
  zoom?: number
  className?: string
  children?: ReactNode
  scroll?: boolean
}) => (
  <MapContainer center={center} zoom={zoom} scrollWheelZoom={scroll} className={clsx("size-full overflow-hidden rounded-3xl", className)}>
    <TileLayer url={TILES} attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' maxZoom={19} />
    <KeepSize />
    {children}
  </MapContainer>
)

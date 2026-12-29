"use client"

import L from "leaflet"
import { useEffect } from "react"
import { Circle, Marker, useMap } from "react-leaflet"
import { BaseMap, type Spot } from "./base"

export type Area = Spot & { key: string; title: string; radius?: number; text?: string }

const Fit = ({ areas }: { areas: Area[] }) => {
  const map = useMap()
  const box = areas.map(({ latitude, longitude, radius = 100 }) => `${latitude},${longitude},${radius}`).join(";")
  useEffect(() => {
    if (!box) return
    const bounds = L.latLngBounds([])
    for (const part of box.split(";")) {
      const [latitude, longitude, radius] = part.split(",").map(Number)
      bounds.extend(L.latLng(latitude, longitude).toBounds(radius * 2))
    }
    map.fitBounds(bounds, { padding: [48, 48], maxZoom: 16, animate: false })
  }, [box, map])
  return null
}

const Follow = ({ area }: { area?: Area }) => {
  const map = useMap()
  const { latitude, longitude } = area ?? {}
  useEffect(() => {
    if (latitude !== undefined && longitude !== undefined) map.panTo([latitude, longitude], { duration: 0.5 })
  }, [latitude, longitude, map])
  return null
}

const bubble = (text: string, isActive: boolean) =>
  L.divIcon({
    className: isActive ? "is-active" : "",
    iconSize: [38, 38],
    html: `<span class="pin" style="width:38px;height:38px;background:var(--role);color:#fff;font:600 15px var(--font-sans)">${text.replace(/[^\w ×]/g, "")}</span>`,
  })

/** Places that reach further than one point: planned work, and spots with many reports. */
const AreaMap = ({ areas, activeKey, onPick, className }: { areas: Area[]; activeKey?: string | null; onPick?: (key: string) => void; className?: string }) => (
  <BaseMap className={className}>
    <Fit areas={areas} />
    <Follow area={areas.find(({ key }) => key === activeKey)} />
    {areas.map(({ key, title, radius, text, latitude, longitude }) => {
      const isActive = key === activeKey
      const events = onPick && { click: () => onPick(key) }
      return (
        <span key={key}>
          {radius && (
            <Circle
              center={[latitude, longitude]}
              radius={radius}
              pathOptions={{ color: "var(--role)", weight: isActive ? 3 : 2, fillOpacity: isActive ? 0.28 : 0.14 }}
              eventHandlers={events}
            />
          )}
          {text && <Marker position={[latitude, longitude]} icon={bubble(text, isActive)} title={title} alt={title} eventHandlers={events} />}
        </span>
      )
    })}
  </BaseMap>
)

export default AreaMap

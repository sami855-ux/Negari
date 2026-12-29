"use client"

import type { LatLng } from "leaflet"
import { useEffect, useMemo, useRef } from "react"
import { Circle, Marker, useMap, useMapEvents } from "react-leaflet"
import { ADDIS, BaseMap, type Spot, dot } from "./base"

const Follow = ({ value, onChange }: { value: Spot | null; onChange: (spot: Spot) => void }) => {
  const map = useMap()
  const own = useRef(false)
  const mark = ({ lat, lng }: LatLng) => {
    own.current = true
    onChange({ latitude: lat, longitude: lng })
  }
  // With a keyboard: arrows move the map, Enter marks its middle.
  useMapEvents({
    click: ({ latlng }) => mark(latlng),
    keydown: ({ originalEvent }) => {
      if (originalEvent.key !== "Enter" || originalEvent.target !== map.getContainer()) return
      originalEvent.preventDefault()
      mark(map.getCenter())
    },
  })
  useEffect(() => {
    if (value && !own.current) map.setView([value.latitude, value.longitude], Math.max(map.getZoom(), 16))
    own.current = false
  }, [map, value])
  return null
}

const PlacePicker = ({ value, onChange, radius }: { value: Spot | null; onChange: (spot: Spot) => void; radius?: number }) => {
  const icon = useMemo(() => dot("var(--role)", 30), [])
  return (
    <BaseMap center={value ? [value.latitude, value.longitude] : ADDIS} className="cursor-crosshair">
      <Follow value={value} onChange={onChange} />
      {value && radius && <Circle center={[value.latitude, value.longitude]} radius={radius} pathOptions={{ color: "var(--role)", weight: 2, fillOpacity: 0.14 }} interactive={false} />}
      {value && (
        <Marker
          position={[value.latitude, value.longitude]}
          icon={icon}
          draggable
          title="The place you marked"
          eventHandlers={{
            dragend: ({ target }) => {
              const { lat, lng } = target.getLatLng()
              onChange({ latitude: lat, longitude: lng })
            },
          }}
        />
      )}
    </BaseMap>
  )
}

export default PlacePicker

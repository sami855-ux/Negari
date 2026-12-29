"use client"

import { useMemo } from "react"
import { Marker, Polygon, useMapEvents } from "react-leaflet"
import type { Region } from "@/lib/types"
import { ADDIS, BaseMap, dot } from "./base"

export type Corner = [number, number]

const AddCorner = ({ onAdd }: { onAdd: (corner: Corner) => void }) => {
  useMapEvents({ click: ({ latlng }) => onAdd([latlng.lat, latlng.lng]) })
  return null
}

const RegionEditor = ({
  corners,
  onChange,
  others,
}: {
  corners: Corner[]
  onChange: (corners: Corner[]) => void
  others: Region[]
}) => {
  const icon = useMemo(() => dot("#6b3fd4", 18), [])
  const start = corners[0] ?? ADDIS
  return (
    <BaseMap center={start} zoom={12} className="cursor-crosshair">
      <AddCorner onAdd={(corner) => onChange([...corners, corner])} />
      {others.map((region) => (
        <Polygon
          key={region.id}
          positions={region.polygon.coordinates[0].map(([lng, lat]) => [lat, lng] as Corner)}
          pathOptions={{ color: "#59636a", weight: 1, fillOpacity: 0.06 }}
          interactive={false}
        />
      ))}
      {corners.length > 1 && <Polygon positions={corners} pathOptions={{ color: "#6b3fd4", weight: 2, fillOpacity: 0.12 }} interactive={false} />}
      {corners.map((corner, index) => (
        <Marker
          key={index}
          position={corner}
          icon={icon}
          draggable
          title="Drag to move. Click to remove."
          eventHandlers={{
            click: () => onChange(corners.filter((_, other) => other !== index)),
            drag: ({ target }) => {
              const { lat, lng } = target.getLatLng()
              onChange(corners.map((old, other) => (other === index ? [lat, lng] : old)))
            },
          }}
        />
      ))}
    </BaseMap>
  )
}

export default RegionEditor

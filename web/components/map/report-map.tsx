"use client"

import L from "leaflet"
import Link from "next/link"
import { useEffect } from "react"
import { Marker, Polygon, Popup, useMap } from "react-leaflet"
import { STATUSES } from "@/lib/format"
import type { Region, Status } from "@/lib/types"
import { BaseMap, type Spot, dot } from "./base"
import { STATUS_COLORS } from "./colors"

export type MapPoint = Spot & { key: string; title: string; status: Status; note?: string | null; href?: string }

const icons = Object.fromEntries(Object.entries(STATUS_COLORS).map(([status, color]) => [status, dot(color)]))
const toLatLng = (region: Pick<Region, "polygon">) =>
  region.polygon.coordinates[0].map(([longitude, latitude]) => [latitude, longitude] as [number, number])

const Fit = ({ points }: { points: Spot[] }) => {
  const map = useMap()
  const box = points.map(({ latitude, longitude }) => `${latitude},${longitude}`).join(";")
  useEffect(() => {
    if (!box) return
    const bounds = L.latLngBounds(box.split(";").map((pair) => pair.split(",").map(Number) as [number, number]))
    map.fitBounds(bounds, { padding: [40, 40], maxZoom: 15, animate: false })
  }, [box, map])
  return null
}

const ReportMap = ({
  points,
  regions = [],
  className,
  scroll,
}: {
  points: MapPoint[]
  regions?: Pick<Region, "id" | "name" | "polygon">[]
  className?: string
  scroll?: boolean
}) => (
  <BaseMap className={className} scroll={scroll}>
    <Fit
      points={
        points.length
          ? points
          : regions.flatMap(toLatLng).map(([latitude, longitude]) => ({ latitude, longitude }))
      }
    />
    {regions.map((region) => (
      <Polygon key={region.id} positions={toLatLng(region)} pathOptions={{ color: "var(--role)", weight: 1.5, fillOpacity: 0.05 }} interactive={false} />
    ))}
    {points.map((point) => (
      <Marker key={point.key} position={[point.latitude, point.longitude]} icon={icons[point.status]} title={point.title}>
        <Popup>
          <strong className="block text-sm font-semibold text-ink">{point.title}</strong>
          <span className="text-[13px] text-muted">
            {STATUSES[point.status]}
            {point.note && `, ${point.note}`}
          </span>
          {point.href && (
            <Link href={point.href} className="mt-1.5 block text-[13px] font-medium !text-role">
              Open report
            </Link>
          )}
        </Popup>
      </Marker>
    ))}
  </BaseMap>
)

export default ReportMap

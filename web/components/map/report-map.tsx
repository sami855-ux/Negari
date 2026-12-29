"use client"

import L from "leaflet"
import Link from "next/link"
import { useEffect } from "react"
import { Circle, Marker, Polygon, Popup, useMap } from "react-leaflet"
import { STATUSES, STATUS_COLORS, span } from "@/lib/format"
import type { Plan, Region, Status } from "@/lib/types"
import { BaseMap, type Spot, dot } from "./base"

export type MapPoint = Spot & { key: string; title: string; status: Status; note?: string | null; href?: string }

const iconsWith = (className?: string) => Object.fromEntries(Object.entries(STATUS_COLORS).map(([status, color]) => [status, dot(color, 20, className)]))
const icons = iconsWith()
const activeIcons = iconsWith("is-active")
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
  plans = [],
  className,
  scroll,
  activeKey,
  onPick,
}: {
  points: MapPoint[]
  regions?: Pick<Region, "id" | "name" | "polygon">[]
  plans?: Plan[]
  className?: string
  scroll?: boolean
  activeKey?: string | null
  onPick?: (key: string) => void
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
    {plans.map((plan) => (
      <Circle
        key={plan.id}
        center={[plan.latitude, plan.longitude]}
        radius={plan.radius}
        pathOptions={{ color: "var(--color-warn)", weight: 2, dashArray: plan.state === "NOW" ? undefined : "6 7", fillColor: "#e0a100", fillOpacity: 0.16 }}
      >
        <Popup>
          <strong className="block text-base font-semibold leading-snug text-ink">{plan.title}</strong>
          <span className="mt-0.5 block text-sm text-muted">{span(plan.startsAt, plan.endsAt)}</span>
          {plan.description && <span className="mt-1.5 block text-sm text-ink">{plan.description}</span>}
        </Popup>
      </Circle>
    ))}
    {points.map((point) => (
      <Marker
        key={point.key}
        position={[point.latitude, point.longitude]}
        icon={(point.key === activeKey ? activeIcons : icons)[point.status]}
        title={point.title}
        alt={point.title}
        eventHandlers={onPick && { click: () => onPick(point.key) }}
      >
        {!onPick && (
          <Popup>
            <strong className="block text-base font-semibold leading-snug text-ink">{point.title}</strong>
            <span className="mt-0.5 block text-sm text-muted">
              {STATUSES[point.status]}
              {point.note && `, ${point.note}`}
            </span>
            {point.href && (
              <Link href={point.href} className="mt-2 block text-sm font-semibold !text-role">
                Follow this report
              </Link>
            )}
          </Popup>
        )}
      </Marker>
    ))}
  </BaseMap>
)

export default ReportMap

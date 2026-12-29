"use client"

import { useState } from "react"
import { useMe } from "@/components/shell/live"
import { Failed, PageHeader, Segments } from "@/components/ui/bits"
import { STATUSES, count } from "@/lib/format"
import { useGet, useList } from "@/lib/hooks"
import type { Region, Report, Status } from "@/lib/types"
import { ReportMap } from "."
import { STATUS_COLORS } from "./colors"

const OPEN: Status[] = ["PENDING", "NEEDS_MORE_INFO", "VERIFIED", "IN_PROGRESS"]

export const MapView = () => {
  const me = useMe()
  const [view, setView] = useState<"open" | "fixed">("open")
  const isCitizen = me.role === "CITIZEN"
  const statuses: Status[] = view === "fixed" ? ["RESOLVED"] : isCitizen ? ["VERIFIED", "IN_PROGRESS"] : me.role === "WORKER" ? ["VERIFIED", "IN_PROGRESS"] : OPEN
  const { data, error, refetch } = useList<Report>(`${isCitizen ? "/reports/feed" : "/reports"}?status=${statuses.join(",")}&pageSize=100`)
  const regions = useGet<Region[]>(me.role === "ADMIN" ? "/regions" : null)
  const shown = regions.data ?? (me.region && me.role === "OFFICER" ? [me.region] : [])
  const more = data && data.meta.total > data.data.length

  return (
    <>
      <PageHeader
        title={isCitizen ? "Around you" : "Map"}
        note={data && (more ? `The newest ${data.data.length} of ${count(data.meta.total, "report")}` : count(data.meta.total, "report"))}
      >
        <Segments
          label="Show"
          value={view}
          onChange={setView}
          options={[
            { value: "open", label: "Open" },
            { value: "fixed", label: "Fixed" },
          ]}
        />
      </PageHeader>
      {error ? (
        <Failed error={error} retry={refetch} />
      ) : (
        <div className="card overflow-hidden">
          <div className="h-[calc(100dvh-16rem)] min-h-96">
            <ReportMap
              className="!rounded-none"
              regions={shown}
              points={(data?.data ?? []).map((report) => ({
                key: report.id,
                title: report.title,
                status: report.status,
                note: report.category?.name,
                href: `/reports/${report.id}`,
                latitude: report.location.latitude,
                longitude: report.location.longitude,
              }))}
            />
          </div>
          <ul className="flex flex-wrap gap-x-5 gap-y-1.5 border-t border-line px-5 py-3 text-sm">
            {statuses.map((status) => (
              <li key={status} className="flex items-center gap-2">
                <span className="size-2.5 rounded-full" style={{ background: STATUS_COLORS[status] }} />
                {STATUSES[status]}
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  )
}

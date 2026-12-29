"use client"

import { MapPinned } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { Preview, usePreview } from "@/components/report/preview"
import { besides } from "@/components/report/report-row"
import { Ring } from "@/components/ring"
import { useMe } from "@/components/shell/live"
import { Empty, Failed, PageHeader, Rows, StatusDot, StatusTag, Switcher } from "@/components/ui/bits"
import { STATUSES, count, place } from "@/lib/format"
import { useGet, useList } from "@/lib/hooks"
import type { Plan, Region, Report, Status } from "@/lib/types"
import Link from "next/link"
import { ReportMap } from "."

const OPEN: Status[] = ["PENDING", "NEEDS_MORE_INFO", "VERIFIED", "IN_PROGRESS"]

/** The same reports twice: as pins, and as a list beside them. Pointing at one shows the other. */
export const MapView = () => {
  const me = useMe()
  const router = useRouter()
  const { openId, open, close } = usePreview()
  const [view, setView] = useState<"open" | "fixed">("open")
  const [pointed, setPointed] = useState<string | null>(null)
  const isCitizen = me.role === "CITIZEN"
  const statuses: Status[] = view === "fixed" ? ["RESOLVED"] : isCitizen || me.role === "WORKER" ? ["VERIFIED", "IN_PROGRESS"] : OPEN
  const { data, error, isPending, refetch } = useList<Report>(`${isCitizen ? "/reports/feed" : "/reports"}?status=${statuses.join(",")}&pageSize=100`)
  const regions = useGet<Region[]>(me.role === "ADMIN" ? "/regions" : null)
  const plans = useList<Plan>("/plans?state=upcoming&pageSize=100")
  const planned = view === "open" ? (plans.data?.data ?? []) : []
  const shown = regions.data ?? (me.region && me.role === "OFFICER" ? [me.region] : [])
  const reports = data?.data ?? []
  const pick = (id: string) => (matchMedia("(min-width: 1024px)").matches ? open(id) : router.push(`/reports/${id}`))

  return (
    <>
      <PageHeader
        title={isCitizen ? "Around you" : "Map"}
        note={data && (data.meta.total > reports.length ? `The newest ${reports.length} of ${count(data.meta.total, "report")}` : count(data.meta.total, "report"))}
      >
        <Switcher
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
        <div className="grid grid-cols-1 gap-x-8 gap-y-6 lg:h-[calc(100dvh-16.5rem)] lg:min-h-110 lg:grid-cols-[22rem_minmax(0,1fr)]">
          <div className="relative h-[52dvh] min-h-80 lg:order-2 lg:h-auto">
            <ReportMap
              className="!rounded-4xl"
              regions={shown}
              plans={planned}
              activeKey={pointed ?? openId}
              onPick={pick}
              points={reports.map(({ id, title, status, location }) => ({ key: id, title, status, latitude: location.latitude, longitude: location.longitude }))}
            />
            {statuses.length > 1 && (
              <ul className="pointer-events-none absolute bottom-4 left-4 flex max-w-[calc(100%-2rem)] flex-wrap gap-x-4 gap-y-1 rounded-3xl bg-white px-4.5 py-2.5 text-sm font-medium shadow-float max-sm:bottom-9">
                {statuses.map((status) => (
                  <li key={status} className="flex items-center gap-2">
                    <StatusDot status={status} />
                    {STATUSES[status]}
                  </li>
                ))}
                {planned.length > 0 && (
                  <li className="flex items-center gap-2">
                    <span className="size-3 rounded-full border-2 border-dashed border-warn" aria-hidden />
                    Planned work
                  </li>
                )}
              </ul>
            )}
          </div>
          <div className="min-h-0 overflow-y-auto lg:-ml-3 lg:pl-3">
            {isPending ? (
              <Rows count={5} />
            ) : reports.length ? (
              <ul onPointerLeave={() => setPointed(null)}>
                {reports.map((report) => (
                  <li key={report.id} onPointerEnter={() => setPointed(report.id)} onFocus={() => setPointed(report.id)}>
                    <Link
                      href={`/reports/${report.id}`}
                      onClick={besides(open, report.id)}
                      className="-mx-3 flex items-center gap-4 rounded-3xl px-3 py-2.5 transition-colors hover:bg-hover focus-visible:-outline-offset-2"
                    >
                      <Ring report={report} />
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">{report.title}</span>
                        <span className="mt-0.5 block truncate text-[15px] text-muted">{place(report)}</span>
                        <span className="mt-1 block">
                          <StatusTag status={report.status} />
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty icon={MapPinned} title="Nothing on the map">
                {view === "open" ? "There is no open report here right now." : "Fixed reports show up here."}
              </Empty>
            )}
          </div>
        </div>
      )}
      <Preview openId={openId} ids={reports.map(({ id }) => id)} onOpen={open} onClose={close} />
    </>
  )
}

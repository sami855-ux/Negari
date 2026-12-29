"use client"

import { ArrowRight, CircleCheck } from "lucide-react"
import Link from "next/link"
import { useState } from "react"
import { Bars } from "@/components/charts/bars"
import { type Day, FlowChart, FlowTable } from "@/components/charts/flow-chart"
import { ReportRow } from "@/components/report/report-row"
import { useMe } from "@/components/shell/live"
import { Empty, Failed, PageHeader, Rows, Segments, Skeleton, Stars } from "@/components/ui/bits"
import { SEVERITIES, count, duration } from "@/lib/format"
import { useGet, useList } from "@/lib/hooks"
import type { Report, Severity, Status } from "@/lib/types"

type Overview = {
  statuses: Partial<Record<Status, number>>
  severities: Partial<Record<Severity, number>>
  categories: { id: string | null; name: string; count: number; resolved: number }[]
  daily: Day[]
  overdue: number
  waitingForWorker: number
  received: number
  receivedBefore: number
  resolved: number
  medianHours: number | null
  rating: { average: number | null; count: number }
}

const change = (now: number, before: number) => {
  if (now === before) return "Same as the period before"
  const gap = count(Math.abs(now - before), "report")
  return `${gap} ${now > before ? "more" : "fewer"} than the period before`
}

export const StaffDashboard = () => {
  const me = useMe()
  const [days, setDays] = useState("30")
  const [asTable, setAsTable] = useState(false)
  const { data, error, refetch } = useGet<Overview>(`/stats/overview?days=${days}`)
  const due = useList<Report>("/reports?status=PENDING,NEEDS_MORE_INFO,VERIFIED,IN_PROGRESS&sort=due&pageSize=6")

  const queue = data && [
    { label: "To review", value: data.statuses.PENDING ?? 0, href: "/reports?status=PENDING" },
    { label: "Without a worker", value: data.waitingForWorker, href: "/reports?status=VERIFIED&unassigned=true" },
    { label: "In progress", value: data.statuses.IN_PROGRESS ?? 0, href: "/reports?status=IN_PROGRESS" },
    { label: "Late", value: data.overdue, href: "/reports?overdue=true&sort=due", isBad: data.overdue > 0 },
  ]

  return (
    <>
      <PageHeader
        title={me.role === "ADMIN" ? "Overview" : (me.region?.name ?? "Overview")}
        note={me.role === "OFFICER" && !me.region ? "You have no region yet. Ask an administrator to add you to one." : undefined}
      >
        <Segments
          label="Period"
          value={days}
          onChange={setDays}
          options={[
            { value: "7", label: "7 days" },
            { value: "30", label: "30 days" },
            { value: "90", label: "90 days" },
          ]}
        />
      </PageHeader>
      {error ? (
        <Failed error={error} retry={refetch} />
      ) : (
        <div className="stagger space-y-6">
          <section className="card grid grid-cols-2 overflow-hidden lg:grid-cols-4" aria-label="Waiting now">
            {(queue ?? Array.from({ length: 4 }, () => null)).map((item, index) => (
              <div key={index} className="border-line [&:nth-child(-n+2)]:border-b odd:border-r lg:border-r lg:last:border-r-0 lg:[&:nth-child(-n+2)]:border-b-0">
                {item ? (
                  <Link href={item.href} className="group flex h-full flex-col p-5 transition-colors hover:bg-[#fafbfb] focus-visible:-outline-offset-2">
                    <span className={`text-[34px] font-semibold leading-none tracking-[-0.03em] ${item.isBad ? "text-danger" : ""}`}>
                      {item.value.toLocaleString("en")}
                    </span>
                    <span className="mt-2 flex items-center gap-1.5 text-[15px] text-muted group-hover:text-ink">
                      {item.label}
                      <ArrowRight className="size-3.5 -translate-x-1 opacity-0 transition-[opacity,translate] group-hover:translate-x-0 group-hover:opacity-100" />
                    </span>
                  </Link>
                ) : (
                  <div className="p-5">
                    <Skeleton className="h-9 w-14" />
                    <Skeleton className="mt-2 h-4 w-24" />
                  </div>
                )}
              </div>
            ))}
          </section>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_21rem]">
            <section className="card p-5 sm:p-6">
              <div className="mb-4 flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-lg font-semibold">
                    {data ? `${count(data.received, "report")} received, ${data.resolved.toLocaleString("en")} fixed` : "Received and fixed"}
                  </h2>
                  {data && <p className="mt-0.5 text-sm text-muted">{change(data.received, data.receivedBefore)}</p>}
                </div>
                <button type="button" onClick={() => setAsTable(!asTable)} className="shrink-0 text-sm font-medium text-role hover:underline">
                  {asTable ? "Show chart" : "Show table"}
                </button>
              </div>
              {!data ? <Skeleton className="h-80" /> : asTable ? <FlowTable data={data.daily} /> : <FlowChart data={data.daily} />}
            </section>

            <section className="card divide-y divide-line">
              <div className="p-5">
                <p className="text-sm text-muted">Half of all reports are fixed within</p>
                {data ? <p className="mt-1 text-2xl font-semibold tracking-[-0.02em]">{duration(data.medianHours)}</p> : <Skeleton className="mt-1 h-8 w-28" />}
              </div>
              <div className="p-5">
                <p className="text-sm text-muted">Residents rate the work</p>
                {!data ? (
                  <Skeleton className="mt-1 h-8 w-28" />
                ) : data.rating.average ? (
                  <Link href="/feedback" className="mt-1 flex items-center gap-3">
                    <span className="text-2xl font-semibold tracking-[-0.02em]">{data.rating.average.toFixed(1)}</span>
                    <Stars value={data.rating.average} />
                    <span className="text-sm text-muted">{data.rating.count}</span>
                  </Link>
                ) : (
                  <p className="mt-1 text-2xl font-semibold tracking-[-0.02em]">No ratings yet</p>
                )}
              </div>
              <div className="p-5">
                <h2 className="mb-4 text-sm text-muted">Open reports by severity</h2>
                {data ? (
                  <Bars
                    rows={(["CRITICAL", "HIGH", "MEDIUM", "LOW"] as Severity[]).map((severity) => ({
                      key: severity,
                      label: SEVERITIES[severity],
                      value: data.severities[severity] ?? 0,
                      href: `/reports?severity=${severity}&status=PENDING,NEEDS_MORE_INFO,VERIFIED,IN_PROGRESS`,
                    }))}
                  />
                ) : (
                  <Skeleton className="h-36" />
                )}
              </div>
            </section>
          </div>

          <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_21rem]">
            <section className="card overflow-hidden">
              <div className="flex items-center justify-between border-b border-line px-5 py-4">
                <h2 className="text-lg font-semibold">Due next</h2>
                <Link href="/reports?sort=due" className="text-sm font-medium text-role hover:underline">
                  See all
                </Link>
              </div>
              {due.isPending ? (
                <Rows count={4} />
              ) : due.data?.data.length ? (
                <div className="divide-y divide-line">
                  {due.data.data.map((report) => (
                    <ReportRow key={report.id} report={report} showWorker compact />
                  ))}
                </div>
              ) : (
                <Empty icon={CircleCheck} title="Nothing is waiting">
                  Every report has been dealt with.
                </Empty>
              )}
            </section>
            <section className="card p-5">
              <h2 className="mb-4 font-semibold">What people report</h2>
              {!data ? (
                <Skeleton className="h-48" />
              ) : data.categories.length ? (
                <Bars
                  rows={data.categories.map(({ id, name, count: value, resolved }) => ({
                    key: name,
                    label: name,
                    value,
                    note: `${resolved} of ${value} fixed`,
                    href: id ? `/reports?categoryId=${id}` : undefined,
                  }))}
                />
              ) : (
                <p className="text-[15px] text-muted">No reports in this period.</p>
              )}
            </section>
          </div>
        </div>
      )}
    </>
  )
}

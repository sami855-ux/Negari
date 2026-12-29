"use client"

import clsx from "clsx"
import { ArrowUpRight, ChartSpline, CircleCheck, Table2, TrendingDown, TrendingUp } from "lucide-react"
import Link from "next/link"
import { useState } from "react"
import { Bars } from "@/components/charts/bars"
import { type Day, FlowChart, FlowTable } from "@/components/charts/flow-chart"
import { Figure } from "@/components/charts/number"
import { CategoryMark } from "@/components/report/category-mark"
import { Preview, usePreview } from "@/components/report/preview"
import { ReportRow } from "@/components/report/report-row"
import { useMe } from "@/components/shell/live"
import { Empty, Failed, PageHeader, Rows, Section, Skeleton, Stars, Switcher, TextLink } from "@/components/ui/bits"
import { Button } from "@/components/ui/button"
import { SEVERITIES, count, duration } from "@/lib/format"
import { useGet, useList } from "@/lib/hooks"
import type { Category, Report, Severity, Status } from "@/lib/types"

type Overview = {
  statuses: Partial<Record<Status, number>>
  severities: Partial<Record<Severity, number>>
  categories: { id: string | null; name: string; count: number; resolved: number }[]
  daily: Day[]
  overdue: number
  held: number
  waitingForWorker: number
  received: number
  receivedBefore: number
  resolved: number
  medianHours: number | null
  rating: { average: number | null; count: number }
}

const OPEN = "PENDING,NEEDS_MORE_INFO,VERIFIED,IN_PROGRESS"

const Change = ({ now, before }: { now: number; before: number }) => {
  const Icon = now < before ? TrendingDown : TrendingUp
  return (
    <p className="mt-1 flex items-center gap-2 text-[15px] text-muted">
      {now !== before && <Icon className="size-4.5" aria-hidden />}
      {now === before ? "Same as the period before" : `${count(Math.abs(now - before), "report")} ${now > before ? "more" : "fewer"} than the period before`}
    </p>
  )
}

const Queue = ({ data }: { data?: Overview }) => {
  const items = [
    { label: "To review", value: data?.statuses.PENDING, href: "/reports?status=PENDING", look: "bg-role text-white hover:bg-role-deep" },
    { label: "Without a worker", value: data?.waitingForWorker, href: "/reports?status=VERIFIED&unassigned=true", look: "bg-role-soft text-role-deep hover:bg-press" },
    { label: "In progress", value: data?.statuses.IN_PROGRESS, note: data?.held ? `${data.held} on hold` : undefined, href: "/reports?status=IN_PROGRESS", look: "bg-fill hover:bg-press" },
    { label: "Late", value: data?.overdue, href: "/reports?overdue=true&sort=due", look: data?.overdue ? "bg-danger-soft text-danger hover:bg-[#fbdfe0]" : "bg-fill hover:bg-press" },
  ]
  return (
    <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Waiting now">
      {items.map(({ label, value, note, href, look }) => (
        <Link key={label} href={href} className={clsx("group flex min-h-36 flex-col justify-between rounded-[1.75rem] p-5 transition-colors duration-200 sm:min-h-40 sm:p-6", look)}>
          <span className="flex items-start justify-between gap-3 font-medium">
            {label}
            <ArrowUpRight className="size-5 shrink-0 opacity-60 transition-[translate,opacity] duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:opacity-100" aria-hidden />
          </span>
          <span className="flex flex-wrap items-baseline justify-between gap-x-3">
            <span className="display text-[clamp(2.75rem,5vw,3.75rem)]">{data ? <Figure value={value ?? 0} /> : <Skeleton className="h-13 w-16 !bg-current opacity-15" />}</span>
            {note && <span className="text-[15px] text-muted">{note}</span>}
          </span>
        </Link>
      ))}
    </section>
  )
}

const Flow = ({ data, isStale }: { data?: Overview; isStale: boolean }) => {
  const [asTable, setAsTable] = useState(false)
  const Icon = asTable ? ChartSpline : Table2
  return (
    <section className="panel min-w-0 p-5 sm:p-7">
      <div className="mb-5 flex items-start justify-between gap-4">
        <div>
          <h2 className="text-[22px] font-semibold leading-snug">{data ? `${count(data.received, "report")} received, ${data.resolved.toLocaleString("en")} fixed` : "Received and fixed"}</h2>
          {data && <Change now={data.received} before={data.receivedBefore} />}
        </div>
        <Button look="plain" size="icon" onClick={() => setAsTable(!asTable)} aria-label={asTable ? "Show chart" : "Show table"} title={asTable ? "Show chart" : "Show table"}>
          <Icon className="size-4.5" />
        </Button>
      </div>
      <div className={clsx("transition-opacity", isStale && "opacity-50")}>{!data ? <Skeleton className="h-83" /> : asTable ? <FlowTable data={data.daily} /> : <FlowChart data={data.daily} />}</div>
    </section>
  )
}

const Speed = ({ data }: { data?: Overview }) => (
  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
    <section className="panel flex flex-col justify-between gap-6 p-6">
      <h2 className="text-base font-medium tracking-normal text-muted">Half of all reports are fixed within</h2>
      {data ? <p className="display text-4xl">{duration(data.medianHours)}</p> : <Skeleton className="h-9 w-32" />}
    </section>
    <section className="panel flex flex-col justify-between gap-6 p-6">
      <h2 className="text-base font-medium tracking-normal text-muted">Residents rate the work</h2>
      {!data ? (
        <Skeleton className="h-9 w-32" />
      ) : data.rating.average ? (
        <Link href="/feedback" className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl">
          <span className="display text-4xl">{data.rating.average.toFixed(1)}</span>
          <Stars value={data.rating.average} />
          <span className="text-[15px] text-muted">{count(data.rating.count, "rating")}</span>
        </Link>
      ) : (
        <p className="display text-3xl">No ratings yet</p>
      )}
    </section>
  </div>
)

export const StaffDashboard = () => {
  const me = useMe()
  const [days, setDays] = useState("30")
  const { data, error, isPlaceholderData, refetch } = useGet<Overview>(`/stats/overview?days=${days}`, { keep: true })
  const due = useList<Report>(`/reports?status=${OPEN}&sort=due&pageSize=7`)
  const categories = useGet<Category[]>("/categories")
  const { openId, open, close } = usePreview()
  const iconOf = (id: string | null) => categories.data?.find((category) => category.id === id) ?? null

  return (
    <>
      <PageHeader
        title={me.role === "ADMIN" ? "Overview" : (me.region?.name ?? "Overview")}
        note={me.role === "OFFICER" && !me.region ? "You have no region yet. Ask an administrator to add you to one." : undefined}
      >
        <Switcher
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
        <div className="stagger space-y-12">
          <div className="space-y-3">
            <Queue data={data} />
            <div className="grid grid-cols-1 gap-3 xl:grid-cols-[minmax(0,1fr)_21rem]">
              <Flow data={data} isStale={isPlaceholderData} />
              <Speed data={data} />
            </div>
          </div>
          <div className="grid grid-cols-1 items-start gap-x-14 gap-y-12 xl:grid-cols-[minmax(0,1fr)_21rem]">
            <Section title="Due next" more={<TextLink href="/reports?sort=due">See all</TextLink>} className="min-w-0">
              {due.isPending ? (
                <Rows count={4} />
              ) : due.data?.data.length ? (
                due.data.data.map((report) => <ReportRow key={report.id} report={report} showWorker isOpen={report.id === openId} onOpen={open} />)
              ) : (
                <Empty icon={CircleCheck} title="Nothing is waiting">
                  Every report has been dealt with.
                </Empty>
              )}
            </Section>
            <div className="grid gap-12 md:grid-cols-2 xl:grid-cols-1">
              <Section title="Open by severity">
                {data ? (
                  <Bars
                    rows={(["CRITICAL", "HIGH", "MEDIUM", "LOW"] as Severity[]).map((severity) => ({
                      key: severity,
                      label: SEVERITIES[severity],
                      value: data.severities[severity] ?? 0,
                      href: `/reports?severity=${severity}&status=${OPEN}`,
                    }))}
                  />
                ) : (
                  <Skeleton className="h-52" />
                )}
              </Section>
              <Section title="What people report">
                {!data ? (
                  <Skeleton className="h-64" />
                ) : data.categories.length ? (
                  <Bars
                    rows={data.categories.map(({ id, name, count: value, resolved }) => ({
                      key: name,
                      label: name,
                      value,
                      note: `${resolved} fixed`,
                      href: id ? `/reports?categoryId=${id}` : undefined,
                      mark: <CategoryMark category={iconOf(id)} />,
                    }))}
                  />
                ) : (
                  <p className="text-muted">No reports in this period.</p>
                )}
              </Section>
            </div>
          </div>
        </div>
      )}
      <Preview openId={openId} ids={due.data?.data.map(({ id }) => id) ?? []} onOpen={open} onClose={close} />
    </>
  )
}

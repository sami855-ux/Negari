"use client"

import { CalendarClock, CalendarPlus, ChevronDown, Repeat } from "lucide-react"
import Link from "next/link"
import { useState } from "react"
import { AreaMap } from "@/components/map"
import { PlanDialog } from "@/components/plans/plan-form"
import { CategoryMark } from "@/components/report/category-mark"
import { useMe } from "@/components/shell/live"
import { Empty, Failed, PageHeader, Rows, StatusDot, Switcher } from "@/components/ui/bits"
import { Button } from "@/components/ui/button"
import { STATUSES, ago, dayOf, money } from "@/lib/format"
import { useGet } from "@/lib/hooks"
import type { CategoryMarkOf, Plan, Report } from "@/lib/types"

type Spot = {
  id: string
  category: CategoryMarkOf
  region: { id: string; name: string } | null
  address: string | null
  latitude: number
  longitude: number
  times: number
  everyDays: number | null
  lastAt: string
  spent: number
  plan: { id: string; title: string; startsAt: string } | null
  reports: Pick<Report, "id" | "code" | "title" | "status" | "createdAt">[]
}

const every = (days: number | null) => (days === null ? null : days < 2 ? "almost every day" : days < 60 ? `about every ${days} days` : `about every ${Math.round(days / 30)} months`)

const Item = ({ spot, isActive, onPick, onPlan }: { spot: Spot; isActive: boolean; onPick: () => void; onPlan?: () => void }) => (
  <li className="-mx-3 rounded-[1.75rem] p-3 transition-colors data-[active=true]:bg-role-soft" data-active={isActive} onPointerEnter={onPick}>
    <button type="button" onClick={onPick} aria-expanded={isActive} className="flex w-full items-center gap-4 rounded-2xl text-left focus-visible:-outline-offset-2">
      <CategoryMark category={spot.category} className={isActive ? "!size-14 !bg-white" : "!size-14"} />
      <span className="min-w-0 grow">
        <span className="block truncate font-semibold">{spot.address ?? spot.region?.name ?? "On the map"}</span>
        <span className="block truncate text-[15px] text-muted">{spot.category.name}</span>
        <span className="block truncate text-[15px] text-muted">{[every(spot.everyDays), `last ${ago(spot.lastAt)}`].filter(Boolean).join(", ")}</span>
      </span>
      <span className="text-right">
        <span className="display block text-3xl tabular-nums">{spot.times}</span>
        <span className="text-sm text-muted">times</span>
      </span>
      <ChevronDown className={`size-5 shrink-0 text-muted transition-transform duration-200 ${isActive ? "rotate-180" : ""}`} aria-hidden />
    </button>
    {isActive && (
      <div className="animate-fade pt-4">
        {spot.spent > 0 && <p className="px-1 pb-3">Repairs here have cost {money(spot.spent)}.</p>}
        <ul className="rounded-3xl bg-white p-2">
          {spot.reports.map((report) => (
            <li key={report.id}>
              <Link href={`/reports/${report.id}`} className="flex items-center gap-3 rounded-2xl px-3 py-2.5 transition-colors hover:bg-fill">
                <span title={STATUSES[report.status]}>
                  <StatusDot status={report.status} />
                  <span className="sr-only">{STATUSES[report.status]}</span>
                </span>
                <span className="min-w-0 grow truncate font-medium">{report.title}</span>
                <span className="shrink-0 text-[15px] text-muted">{ago(report.createdAt)}</span>
              </Link>
            </li>
          ))}
        </ul>
        {spot.plan ? (
          <Link href="/planned" className="mt-3 flex items-center gap-3 rounded-full px-3 py-2 font-medium text-role-deep hover:underline">
            <CalendarClock className="size-5 shrink-0" aria-hidden />
            {spot.plan.title}, {dayOf(spot.plan.startsAt)}
          </Link>
        ) : (
          onPlan && (
            <Button className="mt-3 w-full" onClick={onPlan}>
              <CalendarPlus className="size-4.5" />
              Plan a lasting repair
            </Button>
          )
        )}
      </div>
    )}
  </li>
)

export const TroubleSpots = () => {
  const me = useMe()
  const [months, setMonths] = useState("12")
  const [active, setActive] = useState<string | null>(null)
  const [planning, setPlanning] = useState<Partial<Plan> | null>(null)
  const { data, error, refetch } = useGet<Spot[]>(`/stats/trouble-spots?months=${months}`, { keep: true })
  return (
    <>
      <PageHeader title="Trouble spots" note="Places where the same thing broke three times or more">
        <Switcher
          label="Period"
          value={months}
          onChange={setMonths}
          options={[
            { value: "6", label: "6 months" },
            { value: "12", label: "1 year" },
            { value: "24", label: "2 years" },
          ]}
        />
      </PageHeader>
      {error ? (
        <Failed error={error} retry={refetch} />
      ) : !data ? (
        <Rows count={5} />
      ) : data.length ? (
        <div className="grid grid-cols-1 gap-x-8 gap-y-6 lg:h-[calc(100dvh-15.5rem)] lg:min-h-110 lg:grid-cols-[27rem_minmax(0,1fr)]">
          <div className="h-[42dvh] min-h-72 lg:order-2 lg:h-auto">
            <AreaMap
              className="!rounded-4xl"
              activeKey={active}
              onPick={setActive}
              areas={data.map(({ id, category, latitude, longitude, times }) => ({ key: id, title: `${category.name}, ${times} times`, latitude, longitude, text: String(times) }))}
            />
          </div>
          <ul className="stagger min-h-0 space-y-1 overflow-y-auto max-lg:-mx-3 max-lg:px-3 lg:-ml-3 lg:pl-3">
            {data.map((spot) => (
              <Item
                key={spot.id}
                spot={spot}
                isActive={spot.id === active}
                onPick={() => setActive(spot.id)}
                onPlan={
                  me.permissions.canPlanWork
                    ? () => setPlanning({ title: `Lasting repair: ${spot.category.name.toLowerCase()}`, category: spot.category, latitude: spot.latitude, longitude: spot.longitude, radius: 150, place: spot.address })
                    : undefined
                }
              />
            ))}
          </ul>
        </div>
      ) : (
        <Empty icon={Repeat} title="No trouble spots">
          No place broke three times in this period.
        </Empty>
      )}
      <PlanDialog plan={planning} onClose={() => setPlanning(null)} />
    </>
  )
}

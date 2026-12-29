"use client"

import clsx from "clsx"
import { Banknote, ChartColumn, Download, Table2, TriangleAlert } from "lucide-react"
import Link from "next/link"
import { useState } from "react"
import { Bars } from "@/components/charts/bars"
import { Columns } from "@/components/charts/columns"
import { Figure } from "@/components/charts/number"
import { CategoryMark } from "@/components/report/category-mark"
import { useMe } from "@/components/shell/live"
import { Empty, Failed, PageHeader, Section, Skeleton, Switcher } from "@/components/ui/bits"
import { Button, buttonStyle } from "@/components/ui/button"
import { Filter } from "@/components/ui/field"
import { query } from "@/lib/api"
import { COST_KINDS, count, date, money } from "@/lib/format"
import { useGet } from "@/lib/hooks"
import type { Category, CostKind, Region } from "@/lib/types"

type Group = { id: string | null; name: string; total: number; jobs: number }
type Data = {
  from: string
  to: string
  isBudgetYear: boolean
  total: number
  jobs: number
  average: number
  budget: number | null
  kinds: Record<CostKind, number>
  categories: Group[]
  regions: (Group & { budget: number | null })[]
  months: { month: string; total: number }[]
  largest: { id: string; code: string; title: string; total: number }[]
}

const DAY = 86_400_000
const longMonth = new Intl.DateTimeFormat("en", { month: "long", year: "numeric" })
const shortMonth = new Intl.DateTimeFormat("en", { month: "short" })
const monthDate = (month: string) => new Date(`${month}-15T12:00`)

const Meter = ({ spent, budget, isLarge }: { spent: number; budget: number; isLarge?: boolean }) => {
  const isOver = spent > budget
  return (
    <span className={clsx("block overflow-hidden rounded-full", isLarge ? "h-3 bg-white" : "h-2 bg-[#e1e6e8]")} role="meter" aria-valuemin={0} aria-valuemax={budget} aria-valuenow={spent} aria-label="Part of the budget that is spent">
      <span className="block h-full min-w-1 origin-left animate-[grow_0.7s_cubic-bezier(0.2,0.7,0.2,1)_both] rounded-full transition-[width] duration-500" style={{ width: `${Math.min(100, (spent / budget) * 100)}%`, background: isOver ? "var(--color-danger)" : "var(--role)" }} />
    </span>
  )
}

const Summary = ({ data }: { data: Data }) => {
  const { total, budget, jobs, average } = data
  const left = budget === null ? 0 : budget - total
  return (
    <section className="flex flex-col justify-between gap-8 rounded-4xl bg-role-soft p-6 text-role-deep sm:p-8">
      <div>
        <h2 className="font-medium">{data.isBudgetYear ? "Spent this budget year" : "Spent in this period"}</h2>
        <p className="display mt-2 text-[clamp(2.5rem,4.6vw,3.75rem)]">
          <Figure value={Math.round(total)} /> <span className="text-[0.45em] font-medium tracking-normal">birr</span>
        </p>
      </div>
      {data.isBudgetYear && budget !== null && budget > 0 && (
        <div>
          <Meter spent={total} budget={budget} isLarge />
          <p className={clsx("mt-3 flex items-center gap-2 text-[15px]", left < 0 && "font-semibold text-danger")}>
            {left < 0 && <TriangleAlert className="size-4.5" aria-hidden />}
            {left < 0 ? `${money(-left)} over the budget of ${money(budget)}` : `${money(left)} left of ${money(budget)}`}
          </p>
        </div>
      )}
      <dl className="grid grid-cols-2 gap-4">
        <div className="flex flex-col-reverse">
          <dt className="text-[15px]">{jobs === 1 ? "job" : "jobs"} with costs</dt>
          <dd className="display text-2xl">{jobs.toLocaleString("en")}</dd>
        </div>
        <div className="flex flex-col-reverse">
          <dt className="text-[15px]">on average</dt>
          <dd className="display text-2xl">{money(average)}</dd>
        </div>
      </dl>
    </section>
  )
}

const Months = ({ data }: { data: Data["months"] }) => {
  const [asTable, setAsTable] = useState(false)
  const Icon = asTable ? ChartColumn : Table2
  return (
    <section className="panel min-w-0 p-5 sm:p-7">
      <div className="mb-5 flex items-center justify-between gap-4">
        <h2 className="text-[22px] font-semibold">Month by month</h2>
        <Button look="plain" size="icon" onClick={() => setAsTable(!asTable)} aria-label={asTable ? "Show chart" : "Show table"} title={asTable ? "Show chart" : "Show table"}>
          <Icon className="size-4.5" />
        </Button>
      </div>
      {asTable ? (
        <div className="h-65 overflow-y-auto">
          <table className="w-full text-[15px]">
            <tbody className="tabular-nums">
              {data.toReversed().map(({ month, total }) => (
                <tr key={month}>
                  <td className="py-2">{longMonth.format(monthDate(month))}</td>
                  <td className="py-2 text-right font-medium">{money(total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Columns label="Costs per month" format={money} data={data.map(({ month, total }) => ({ key: month, label: longMonth.format(monthDate(month)), short: shortMonth.format(monthDate(month)), value: total }))} />
      )}
    </section>
  )
}

type Period = "year" | "90" | "365"

const Areas = ({ regions, isBudgetYear }: { regions: Data["regions"]; isBudgetYear: boolean }) => (
  <ul className="space-y-5">
    {regions.map(({ id, name, total, jobs, budget }) => {
      const hasBudget = isBudgetYear && Boolean(budget)
      const isOver = hasBudget && total > budget!
      return (
        <li key={id ?? "none"}>
          <p className="mb-2 flex items-baseline justify-between gap-4 text-[15px]">
            <span className="truncate font-medium">{name}</span>
            <span className="font-semibold tabular-nums">{money(total)}</span>
          </p>
          {hasBudget && <Meter spent={total} budget={budget!} />}
          <p className={clsx("mt-1.5 text-sm", isOver ? "font-semibold text-danger" : "text-muted")}>
            {[count(jobs, "job"), hasBudget && (isOver ? `${money(total - budget!)} over budget` : `${Math.round((total / budget!) * 100)}% of ${money(budget!)}`)].filter(Boolean).join(", ")}
          </p>
        </li>
      )
    })}
  </ul>
)

export const CostsPage = () => {
  const me = useMe()
  const [period, setPeriod] = useState<Period>("year")
  const [today] = useState(() => Date.now())
  const [regionId, setRegionId] = useState("")
  const filters = query({ regionId, ...(period !== "year" && { from: new Date(today - Number(period) * DAY).toISOString(), to: new Date(today + DAY).toISOString() }) })
  const { data, error, isPlaceholderData, refetch } = useGet<Data>(`/stats/costs${filters}`, { keep: true })
  const regions = useGet<Region[]>(me.role === "ADMIN" ? "/regions" : null)
  const categories = useGet<Category[]>("/categories")
  return (
    <>
      <PageHeader title="Costs" note={data && `${date(data.from)} to ${date(new Date(new Date(data.to).getTime() - 1))}`}>
        {regions.data && (
          <Filter label="Area" value={regionId} onChange={(event) => setRegionId(event.target.value)}>
            <option value="">Every area</option>
            {regions.data.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </Filter>
        )}
        <Switcher
          className="max-sm:order-last max-sm:w-full"
          label="Period"
          value={period}
          onChange={setPeriod}
          options={[
            { value: "year", label: "Budget year" },
            { value: "90", label: "90 days" },
            { value: "365", label: "1 year" },
          ]}
        />
        {me.permissions.canExportReports && (
          <a href={`/api/stats/costs.csv${filters}`} download title="Download CSV" className={buttonStyle({ look: "plain", className: "!w-11 !px-0" })}>
            <Download className="size-4.5" />
            <span className="sr-only">Download CSV</span>
          </a>
        )}
      </PageHeader>
      {error ? (
        <Failed error={error} retry={refetch} />
      ) : !data ? (
        <Skeleton className="h-96" />
      ) : !data.jobs ? (
        <Empty icon={Banknote} title="No costs in this period">
          Workers and officers add materials, labor and transport on each report.
        </Empty>
      ) : (
        <div className={clsx("stagger space-y-12 transition-opacity", isPlaceholderData && "opacity-55")}>
          <div className="grid grid-cols-1 gap-3 xl:grid-cols-[24rem_minmax(0,1fr)]">
            <Summary data={data} />
            <Months data={data.months} />
          </div>
          <div className="grid grid-cols-1 items-start gap-x-14 gap-y-12 md:grid-cols-2 xl:grid-cols-3">
            <Section title="By area">
              <Areas regions={data.regions} isBudgetYear={data.isBudgetYear} />
            </Section>
            <Section title="By category">
              <Bars
                rows={data.categories.map(({ id, name, total, jobs }) => ({
                  key: name,
                  label: name,
                  value: total,
                  text: money(total),
                  note: count(jobs, "job"),
                  mark: <CategoryMark category={categories.data?.find((category) => category.id === id) ?? null} />,
                }))}
              />
            </Section>
            <div className="space-y-12">
              <Section title="What it went into">
                <Bars rows={(Object.keys(COST_KINDS) as CostKind[]).filter((kind) => data.kinds[kind] > 0).map((kind) => ({ key: kind, label: COST_KINDS[kind], value: data.kinds[kind], text: money(data.kinds[kind]) }))} />
              </Section>
              <Section title="Largest jobs">
                <ul className="-mx-3">
                  {data.largest.slice(0, 5).map(({ id, code, title, total }) => (
                    <li key={id}>
                      <Link href={`/reports/${id}`} className="flex items-center gap-4 rounded-2xl px-3 py-2.5 transition-colors hover:bg-hover focus-visible:-outline-offset-2">
                        <span className="min-w-0 grow">
                          <span className="block truncate font-medium">{title}</span>
                          <span className="text-sm tabular-nums text-muted">{code}</span>
                        </span>
                        <span className="shrink-0 font-medium tabular-nums">{money(total)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </Section>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

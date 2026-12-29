"use client"

import { Avatar, Failed, SeverityTag, Skeleton, StatusDot, TextLink } from "@/components/ui/bits"
import { Ring, Thumb } from "@/components/ring"
import { query } from "@/lib/api"
import { place } from "@/lib/format"
import { useList } from "@/lib/hooks"
import type { Report, Status } from "@/lib/types"
import Link from "next/link"
import { Voices, When, besides } from "./report-row"

const COLUMNS: { title: string; dot: Status; status: string; sort: string }[] = [
  { title: "To review", dot: "PENDING", status: "PENDING,NEEDS_MORE_INFO", sort: "oldest" },
  { title: "Verified", dot: "VERIFIED", status: "VERIFIED", sort: "due" },
  { title: "In progress", dot: "IN_PROGRESS", status: "IN_PROGRESS", sort: "due" },
  { title: "Fixed", dot: "RESOLVED", status: "RESOLVED", sort: "newest" },
]
const SIZE = 12

const Card = ({ report, onOpen }: { report: Report; onOpen: (id: string) => void }) => (
  <Link
    href={`/reports/${report.id}`}
    onClick={besides(onOpen, report.id)}
    className="block animate-fade rounded-3xl bg-white p-2 transition-shadow duration-200 hover:shadow-float focus-visible:-outline-offset-2"
  >
    {report.images[0] && <Thumb report={report} className="mb-1 aspect-[16/10] w-full rounded-[1.1rem]" />}
    <div className="p-2">
      <div className="flex items-start gap-3">
        {!report.images[0] && <Ring report={report} className="size-11" />}
        <div className="min-w-0 grow">
          <p className="line-clamp-2 font-semibold leading-snug">{report.title}</p>
          <p className="mt-0.5 truncate text-sm text-muted">{place(report)}</p>
        </div>
      </div>
      <div className="mt-3 flex min-h-8 items-center gap-3 text-sm text-muted">
        <SeverityTag severity={report.severity} short />
        <Voices count={report.supportCount} />
        <span className="ml-auto">
          <When report={report} />
        </span>
        {report.worker && (
          <span title={report.worker.username}>
            <Avatar person={report.worker} size="sm" />
          </span>
        )}
      </div>
    </div>
  </Link>
)

type ColumnProps = { column: (typeof COLUMNS)[number]; filters: Record<string, string>; onOpen: (id: string) => void }

const Column = ({ column: { title, dot, status, sort }, filters, onOpen }: ColumnProps) => {
  const { data, error, refetch } = useList<Report>(`/reports${query({ ...filters, status, sort, pageSize: SIZE })}`)
  const more = data ? data.meta.total - data.data.length : 0
  return (
    <section className="panel flex w-72 shrink-0 snap-start flex-col p-2.5 xl:w-auto xl:min-w-0 xl:flex-1" aria-label={title}>
      <h2 className="flex items-center gap-2.5 px-2.5 pb-3.5 pt-2 text-base font-semibold">
        <StatusDot status={dot} />
        {title}
        {data && <span className="ml-auto font-medium tabular-nums text-muted">{data.meta.total}</span>}
      </h2>
      <div className="space-y-2">
        {error ? <Failed error={error} retry={refetch} /> : data ? data.data.map((report) => <Card key={report.id} report={report} onOpen={onOpen} />) : [0, 1, 2].map((key) => <Skeleton key={key} className="h-32" />)}
        {data?.data.length === 0 && <p className="px-2.5 pb-6 pt-2 text-[15px] text-muted">Nothing here.</p>}
      </div>
      {more > 0 && (
        <p className="p-3 text-center">
          <TextLink href={`/reports${query({ ...filters, status })}`}>{more} more</TextLink>
        </p>
      )}
    </section>
  )
}

export const Board = ({ filters, onOpen }: { filters: Record<string, string>; onOpen: (id: string) => void }) => (
  <div className="no-bar -mx-4 flex snap-x scroll-px-4 items-start gap-3 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:scroll-px-6 sm:px-6 lg:-mx-10 lg:scroll-px-10 lg:px-10">
    {COLUMNS.map((column) => (
      <Column key={column.title} column={column} filters={filters} onOpen={onOpen} />
    ))}
  </div>
)

import clsx from "clsx"
import { Pause, ThumbsUp, TriangleAlert } from "lucide-react"
import Link from "next/link"
import type { MouseEvent } from "react"
import { Ring } from "@/components/ring"
import { Avatar, SeverityTag, StatusTag } from "@/components/ui/bits"
import { ago, distance, place } from "@/lib/format"
import type { Report } from "@/lib/types"

const isPlainClick = (event: MouseEvent) => event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey

/** On wide screens a report opens beside the list. Phones and new tabs get its own page. */
export const besides = (open?: (id: string) => void, id?: string) => (event: MouseEvent) => {
  if (!open || !id || !isPlainClick(event) || !matchMedia("(min-width: 1024px)").matches) return
  event.preventDefault()
  open(id)
}

const mark = "flex items-center gap-1.5 whitespace-nowrap text-[15px] font-semibold"

export const When = ({ report }: { report: Report }) => {
  if (report.alert && !report.alert.answeredAt && ["PENDING", "NEEDS_MORE_INFO"].includes(report.status)) {
    return (
      <span className={clsx(mark, "text-danger")}>
        <TriangleAlert className="size-4" aria-hidden />
        Danger
      </span>
    )
  }
  if (report.hold) {
    return (
      <span className={clsx(mark, "text-warn")}>
        <Pause className="size-4" aria-hidden />
        On hold
      </span>
    )
  }
  return <span className={clsx("whitespace-nowrap text-[15px]", report.isOverdue ? "font-semibold text-danger" : "text-muted")}>{report.isOverdue ? "Late" : ago(report.createdAt)}</span>
}

/** One entry can stand for several reports, and for people who said they have the problem too. */
export const Voices = ({ count }: { count: number }) =>
  count > 0 ? (
    <span className="flex shrink-0 items-center gap-1" title="People with the same problem">
      <ThumbsUp className="size-4" aria-hidden />
      {count}
    </span>
  ) : null

type Props = { report: Report; showWorker?: boolean; isOpen?: boolean; onOpen?: (id: string) => void }

export const ReportRow = ({ report, showWorker, isOpen, onOpen }: Props) => (
  <div className="@container">
    <Link
      href={`/reports/${report.id}`}
      onClick={besides(onOpen, report.id)}
      aria-current={isOpen || undefined}
      className="-mx-3 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 rounded-3xl px-3 py-2.5 transition-colors hover:bg-hover focus-visible:-outline-offset-2 aria-[current=true]:bg-role-soft @3xl:grid-cols-[auto_minmax(0,1fr)_6rem_10.5rem_2rem_6rem]"
    >
      <Ring report={report} />
      <div className="min-w-0">
        <p className="truncate font-semibold">{report.title}</p>
        <p className="mt-0.5 flex items-center gap-3 text-[15px] text-muted">
          <span className="truncate">{report.distance === undefined ? place(report) : `${distance(report.distance)} away`}</span>
          <span className="contents @max-3xl:hidden">
            <Voices count={report.supportCount} />
          </span>
        </p>
        <p className="mt-1 flex items-center justify-between gap-3 @3xl:hidden">
          <span className="flex items-center gap-3 text-[15px] text-muted">
            <span className="text-ink">
              <StatusTag status={report.status} />
            </span>
            <Voices count={report.supportCount} />
          </span>
          <When report={report} />
        </p>
      </div>
      <span className="hidden @3xl:flex">
        <SeverityTag severity={report.severity} />
      </span>
      <span className="hidden @3xl:flex">
        <StatusTag status={report.status} />
      </span>
      <span className="hidden @3xl:flex">
        {showWorker && report.worker && (
          <span title={report.worker.username}>
            <Avatar person={report.worker} size="sm" />
          </span>
        )}
      </span>
      <span className="hidden justify-end @3xl:flex">
        <When report={report} />
      </span>
    </Link>
  </div>
)

import clsx from "clsx"
import { MapPin, ThumbsUp, TriangleAlert } from "lucide-react"
import Link from "next/link"
import { TrailBar } from "@/components/trail"
import { Avatar, SeverityTag, StatusTag } from "@/components/ui/bits"
import { ago, distance, place } from "@/lib/format"
import type { Report } from "@/lib/types"
import { CategoryMark } from "./category-mark"

export const ReportRow = ({ report, showWorker, compact }: { report: Report; showWorker?: boolean; compact?: boolean }) => (
  <Link
    href={`/reports/${report.id}`}
    className={clsx(
      "group grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-3 px-4 py-3.5 transition-colors hover:bg-[#fafbfb] focus-visible:-outline-offset-2",
      compact ? "md:grid-cols-[auto_minmax(0,1fr)_1.5rem_9rem_7rem]" : "md:grid-cols-[auto_minmax(0,1fr)_7rem_9rem_7.5rem]"
    )}
  >
    {report.images[0] ? (
      <img src={report.images[0]} alt="" loading="lazy" className="size-11 rounded-lg object-cover" />
    ) : (
      <CategoryMark category={report.category} className="size-11" />
    )}
    <div className="min-w-0">
      <p className="truncate font-medium group-hover:text-role">{report.title}</p>
      <p className="mt-0.5 flex items-center gap-1.5 text-[13px] text-muted">
        <span className="shrink-0 whitespace-nowrap tabular-nums">{report.code}</span>
        <MapPin className="size-3.5 shrink-0" aria-hidden />
        <span className="truncate">{report.distance === undefined ? place(report) : `${distance(report.distance)} away`}</span>
        {report.supportCount > 0 && (
          <span className="flex shrink-0 items-center gap-1" title="People with the same problem">
            <ThumbsUp className="size-3.5" aria-hidden />
            {report.supportCount}
          </span>
        )}
      </p>
    </div>
    <div className="hidden md:block">
      <SeverityTag severity={report.severity} short={compact} />
    </div>
    <div className="col-span-2 flex items-center justify-between gap-3 md:col-span-1 md:block md:space-y-2">
      <StatusTag status={report.status} />
      <TrailBar report={report} />
    </div>
    <div className="hidden items-center justify-end gap-2 text-right text-[13px] text-muted md:flex">
      {showWorker && report.worker && (
        <span title={report.worker.username}>
          <Avatar person={report.worker} size="sm" />
        </span>
      )}
      <span className={clsx("whitespace-nowrap", report.isOverdue && "font-medium text-danger")}>
        {report.isOverdue ? (
          <span className="flex items-center gap-1">
            <TriangleAlert className="size-3.5" aria-hidden />
            Late
          </span>
        ) : (
          ago(report.createdAt)
        )}
      </span>
    </div>
  </Link>
)

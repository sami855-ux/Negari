"use client"

import { CircleCheck, Clock, Coffee, Navigation, TriangleAlert } from "lucide-react"
import Link from "next/link"
import { Preview, usePreview } from "@/components/report/preview"
import { ReportRow } from "@/components/report/report-row"
import { Cover } from "@/components/ring"
import { Empty, Failed, PageHeader, Rows, Section, SeverityTag } from "@/components/ui/bits"
import { LinkButton, buttonStyle } from "@/components/ui/button"
import { count, dateTime, place } from "@/lib/format"
import { useList } from "@/lib/hooks"
import type { Report } from "@/lib/types"

/** The task to go to now: what is started already, then whatever is due first. */
const Next = ({ report }: { report: Report }) => (
  <section className="grid overflow-hidden rounded-4xl bg-role-soft md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]" aria-label="Your next task">
    <Cover report={report} ring="size-44" className="!bg-white/55 max-md:aspect-[16/9] md:h-full md:min-h-80 [&_img]:max-md:max-h-72" />
    <div className="flex flex-col p-6 sm:p-9">
      <p className="font-semibold text-role">{report.status === "IN_PROGRESS" ? "You are working on this" : "Next"}</p>
      <h2 className="display mt-2 text-[clamp(1.6rem,3vw,2.3rem)] !leading-[1.1]">
        <Link href={`/reports/${report.id}`} className="hover:underline">
          {report.title}
        </Link>
      </h2>
      <p className="mt-3 text-lg">{place(report)}</p>
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
        <SeverityTag severity={report.severity} />
        {report.dueAt && (
          <span className={`flex items-center gap-2 text-[15px] ${report.isOverdue ? "font-semibold text-danger" : ""}`}>
            {report.isOverdue ? <TriangleAlert className="size-4.5" /> : <Clock className="size-4.5" />}
            {report.isOverdue ? "Was due" : "Due"} {dateTime(report.dueAt)}
          </span>
        )}
      </div>
      <div className="mt-auto flex flex-wrap gap-2 pt-7">
        <LinkButton size="lg" href={`/reports/${report.id}`} className="grow">
          Open the task
        </LinkButton>
        <a
          href={`https://www.google.com/maps/dir/?api=1&destination=${report.location.latitude},${report.location.longitude}`}
          target="_blank"
          rel="noreferrer"
          className={buttonStyle({ look: "white", size: "lg", className: "grow" })}
        >
          <Navigation className="size-5" />
          Directions
        </a>
      </div>
    </div>
  </section>
)

export const WorkerDashboard = () => {
  const { data, error, isPending, refetch } = useList<Report>("/reports?sort=due&status=VERIFIED,IN_PROGRESS,RESOLVED&pageSize=50")
  const { openId, open, close } = usePreview()
  const tasks = data?.data ?? []
  const active = tasks.filter(({ status }) => status !== "RESOLVED")
  const late = active.filter(({ isOverdue }) => isOverdue)
  const ready = active.filter(({ hold }) => !hold)
  const working = ready.filter(({ status }) => status === "IN_PROGRESS")
  const next = working[0] ?? ready[0]
  const groups = [
    { title: "Working on", reports: working.filter((report) => report !== next) },
    { title: "To start", reports: ready.filter((report) => report.status === "VERIFIED" && report !== next) },
    { title: "On hold", reports: active.filter(({ hold }) => hold) },
    { title: "Waiting for the resident", reports: tasks.filter(({ status, confirmedAt }) => status === "RESOLVED" && !confirmedAt) },
  ].filter(({ reports }) => reports.length)
  return (
    <>
      <PageHeader title="Today" note={data && (active.length ? `${count(active.length, "open task")}${late.length ? `, ${late.length} late` : ""}` : "No open tasks")} />
      {error ? (
        <Failed error={error} retry={refetch} />
      ) : isPending ? (
        <Rows />
      ) : (
        <div className="stagger space-y-12">
          {next ? (
            <Next report={next} />
          ) : (
            <Empty icon={groups.length ? CircleCheck : Coffee} title={active.length ? "Everything open is on hold" : "You are all caught up"}>
              New tasks show up here as soon as an officer gives you one.
            </Empty>
          )}
          {groups.map(({ title, reports }) => (
            <Section key={title} title={title} more={<span className="tabular-nums text-muted">{reports.length}</span>}>
              {reports.map((report) => (
                <ReportRow key={report.id} report={report} isOpen={report.id === openId} onOpen={open} />
              ))}
            </Section>
          ))}
        </div>
      )}
      <Preview openId={openId} ids={groups.flatMap(({ reports }) => reports.map(({ id }) => id))} onOpen={open} onClose={close} />
    </>
  )
}

"use client"

import { CircleCheck, Coffee } from "lucide-react"
import { ReportRow } from "@/components/report/report-row"
import { Empty, Failed, PageHeader, Rows } from "@/components/ui/bits"
import { count } from "@/lib/format"
import { useList } from "@/lib/hooks"
import type { Report } from "@/lib/types"

const Group = ({ title, reports }: { title: string; reports: Report[] }) =>
  reports.length ? (
    <section className="card overflow-hidden">
      <h2 className="border-b border-line px-5 py-4 text-lg font-semibold">
        {title} <span className="font-normal text-muted">{reports.length}</span>
      </h2>
      <div className="divide-y divide-line">
        {reports.map((report) => (
          <ReportRow key={report.id} report={report} />
        ))}
      </div>
    </section>
  ) : null

export const WorkerDashboard = () => {
  const { data, error, isPending, refetch } = useList<Report>("/reports?sort=due&status=VERIFIED,IN_PROGRESS,RESOLVED&pageSize=50")
  const tasks = data?.data ?? []
  const open = tasks.filter(({ status }) => status !== "RESOLVED")
  const late = open.filter(({ isOverdue }) => isOverdue)
  const waiting = tasks.filter(({ status, confirmedAt }) => status === "RESOLVED" && !confirmedAt)
  return (
    <>
      <PageHeader
        title="Today"
        note={data && (open.length ? `${count(open.length, "open task")}${late.length ? `, ${late.length} late` : ""}` : "No open tasks")}
      />
      {error ? (
        <Failed error={error} retry={refetch} />
      ) : isPending ? (
        <div className="card">
          <Rows />
        </div>
      ) : (
        <div className="stagger space-y-6">
          <Group title="Working on" reports={open.filter(({ status }) => status === "IN_PROGRESS")} />
          <Group title="To start" reports={open.filter(({ status }) => status === "VERIFIED")} />
          <Group title="Waiting for the resident" reports={waiting} />
          {!open.length && (
            <div className="card">
              <Empty icon={waiting.length ? CircleCheck : Coffee} title="You are all caught up">
                New tasks show up here as soon as an officer gives you one.
              </Empty>
            </div>
          )}
        </div>
      )}
    </>
  )
}

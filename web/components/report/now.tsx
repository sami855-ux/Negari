import { Clock, TriangleAlert } from "lucide-react"
import type { ReactNode } from "react"
import { TrailSteps } from "@/components/trail"
import { dateTime, trailSteps } from "@/lib/format"
import type { Me, Report } from "@/lib/types"

const nextLine = (report: Report, me: Me): string => {
  const can = (action: string) => report.actions?.includes(action as never)
  const { status } = report
  if (can("confirm")) return "The work is finished. Is it really fixed?"
  if (can("provide-info")) return "The officer needs a bit more from you."
  if (can("start")) return "This one is yours. Start when you get there."
  if (me.role === "WORKER" && can("resolve")) return "Working on it? Add photos when it is done."
  if (can("verify") && status === "PENDING") return "Check the details, then verify it."
  if (can("assign") && !report.worker) return "Choose who will fix it."
  return {
    PENDING: "An officer will look at this soon.",
    NEEDS_MORE_INFO: "Waiting for the resident to add details.",
    VERIFIED: report.worker ? "Waiting for the worker to start." : "Waiting for a worker.",
    IN_PROGRESS: "The worker is on it.",
    RESOLVED: report.confirmedAt ? "Fixed and confirmed. All done." : "Waiting for the resident to confirm.",
    REJECTED: "This report was declined.",
  }[status]
}

/** One sentence about what happens now, in the color of whoever has to do it. */
export const Now = ({ report, me, children }: { report: Report; me: Me; children?: ReactNode }) => {
  const steps = trailSteps(report)
  const isStopped = report.status === "REJECTED"
  const role = report.status === "NEEDS_MORE_INFO" ? "CITIZEN" : (steps.find(({ state }) => state === "next")?.role ?? "CITIZEN")
  const isOpen = !["RESOLVED", "REJECTED"].includes(report.status)
  return (
    <section data-role={isStopped ? undefined : role} className={isStopped ? "panel p-6" : "rounded-[1.75rem] bg-role-soft p-6 transition-colors duration-500"}>
      {!isStopped && <TrailSteps steps={steps} />}
      <h2 className={isStopped ? "text-[22px] font-semibold leading-snug" : "mt-5 text-[22px] font-semibold leading-snug text-role-deep"}>{nextLine(report, me)}</h2>
      {report.rejectionReason && <p className="mt-2 leading-relaxed">{report.rejectionReason}</p>}
      {report.dueAt && isOpen && (
        <p className={`mt-2 flex items-center gap-2 text-[15px] ${report.isOverdue ? "font-semibold text-danger" : "text-role-deep"}`}>
          {report.isOverdue ? <TriangleAlert className="size-4.5" /> : <Clock className="size-4.5" />}
          {report.isOverdue ? "Was due" : "Due"} {dateTime(report.dueAt)}
        </p>
      )}
      <div data-role={me.role} className="mt-5 empty:hidden">
        {children}
      </div>
    </section>
  )
}

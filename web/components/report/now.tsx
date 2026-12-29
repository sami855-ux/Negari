import { CalendarClock, Clock, Combine, Hash, type LucideIcon, ShieldCheck, TriangleAlert } from "lucide-react"
import Link from "next/link"
import type { ReactNode } from "react"
import { TrailSteps } from "@/components/trail"
import { HOLD_REASONS, dateTime, dayOf, trailSteps } from "@/lib/format"
import type { Me, Report } from "@/lib/types"

const nextLine = (report: Report, me: Me): string => {
  const can = (action: string) => report.actions?.includes(action as never)
  const { status, hold, partner } = report
  if (can("answer-alert")) return "Someone could get hurt here."
  if (hold) return `On hold: ${HOLD_REASONS[hold.reason].toLowerCase()}`
  if (can("confirm")) return "The work is finished. Is it really fixed?"
  if (can("provide-info")) return "The officer needs a bit more from you."
  if (can("start")) return "This one is yours. Start when you get there."
  if (me.role === "WORKER" && can("resolve")) return "Working on it? Add photos when it is done."
  if (can("verify") && status === "PENDING") return "Check the details, then verify it."
  if (partner && status === "VERIFIED") return `Waiting for ${partner.name} to answer.`
  if (partner && status === "IN_PROGRESS") return `${partner.name} is on it.`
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

const Line = ({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) => (
  <p className="mt-2 flex items-center gap-2 text-[15px]">
    <Icon className="size-4.5 shrink-0" aria-hidden />
    <span>{children}</span>
  </p>
)

const lookOf = (report: Report) => {
  if (report.status === "REJECTED") return ["panel p-6", ""]
  if (report.actions?.includes("answer-alert")) return ["rounded-[1.75rem] bg-danger-soft p-6", "text-danger"]
  if (report.hold) return ["rounded-[1.75rem] bg-warn-soft p-6", "text-warn"]
  return ["rounded-[1.75rem] bg-role-soft p-6 transition-colors duration-500", "text-role-deep"]
}

/** One sentence about what happens now, in the color of whoever has to do it. */
export const Now = ({ report, me, children }: { report: Report; me: Me; children?: ReactNode }) => {
  const steps = trailSteps(report)
  const isStopped = report.status === "REJECTED"
  const role = report.status === "NEEDS_MORE_INFO" ? "CITIZEN" : (steps.find(({ state }) => state === "next")?.role ?? "CITIZEN")
  const isOpen = !["RESOLVED", "REJECTED"].includes(report.status)
  const { hold, partner, alert, joinedTo } = report
  const [box, text] = lookOf(report)
  return (
    <section data-role={isStopped ? undefined : role} className={box}>
      {!isStopped && <TrailSteps steps={steps} />}
      <h2 className={`text-[22px] font-semibold leading-snug ${isStopped ? "" : "mt-5"} ${text}`}>{nextLine(report, me)}</h2>
      {report.rejectionReason && <p className="mt-2 leading-relaxed">{report.rejectionReason}</p>}
      {hold?.note && <p className="mt-2 leading-relaxed">{hold.note}</p>}
      <div className={text}>
        {hold?.until && <Line icon={CalendarClock}>Likely until {dayOf(hold.until)}</Line>}
        {isOpen && partner?.promisedAt && <Line icon={CalendarClock}>Promised for {dayOf(partner.promisedAt)}</Line>}
        {partner?.reference && me.role !== "CITIZEN" && <Line icon={Hash}>Their number: {partner.reference}</Line>}
        {isOpen && alert?.answeredBy && (
          <Line icon={ShieldCheck}>
            {alert.answeredBy.id === me.id ? "You" : alert.answeredBy.username} answered the alert, {dateTime(alert.answeredAt!)}
          </Line>
        )}
        {joinedTo && (
          <Line icon={Combine}>
            {report.isMine ? (
              `Several people reported this. You get every update of ${joinedTo.code}.`
            ) : (
              <>
                Part of{" "}
                <Link href={`/reports/${joinedTo.id}`} className="font-semibold underline underline-offset-2">
                  {joinedTo.code}
                </Link>
              </>
            )}
          </Line>
        )}
      </div>
      {report.dueAt && isOpen && !hold && (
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

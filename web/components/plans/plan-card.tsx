import clsx from "clsx"
import type { ReactNode } from "react"
import { inCity } from "@/lib/clock"
import { span } from "@/lib/format"
import type { Plan } from "@/lib/types"

const month = inCity({ month: "short" })
const dayOfMonth = inCity({ day: "numeric" })

const NOTES = { PLANNED: "", NOW: "Happening now", DONE: "Done", CANCELLED: "Cancelled" }

/** A day to tear off a calendar, and what happens then. */
export const PlanCard = ({ plan, isActive, children, onDark }: { plan: Plan; isActive?: boolean; onDark?: boolean; children?: ReactNode }) => {
  const isOver = plan.state === "DONE" || plan.state === "CANCELLED"
  return (
    <span className="flex items-start gap-4 text-left">
      <span className={clsx("flex w-16 shrink-0 flex-col items-center rounded-[1.25rem] py-2.5 transition-colors", isOver ? "bg-field text-muted" : isActive || plan.state === "NOW" ? "bg-role text-white" : onDark ? "bg-white text-role-deep" : "bg-role-soft text-role-deep")}>
        <span className="text-[13px] font-semibold">{month(plan.startsAt)}</span>
        <span className="display text-[1.7rem] !leading-none tabular-nums">{dayOfMonth(plan.startsAt)}</span>
      </span>
      <span className="min-w-0 grow">
        <span className={clsx("block font-semibold leading-snug", plan.state === "CANCELLED" && "line-through")}>{plan.title}</span>
        <span className="mt-0.5 block text-[15px] text-muted">{span(plan.startsAt, plan.endsAt)}</span>
        <span className="block truncate text-[15px] text-muted">{[plan.place, plan.region?.name].filter(Boolean).join(", ")}</span>
        {NOTES[plan.state] && (
          <span className={clsx("mt-1.5 flex items-center gap-2 text-[15px] font-semibold", isOver ? "text-muted" : "text-role")}>
            {!isOver && <span className="size-2 animate-pulse rounded-full bg-role" aria-hidden />}
            {NOTES[plan.state]}
          </span>
        )}
      </span>
      {children}
    </span>
  )
}

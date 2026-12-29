import clsx from "clsx"
import { EVENTS, ROLES, type StepState, dateTime, trailSteps } from "@/lib/format"
import type { Report, TrailEvent } from "@/lib/types"

// The small version for lists: one bar per step, in the color of whoever does that step.
export const TrailBar = ({ report }: { report: Pick<Report, "status" | "worker" | "confirmedAt"> }) => {
  const steps = trailSteps(report)
  const now = steps.find(({ state }) => state === "now")
  const isStopped = report.status === "REJECTED"
  return (
    <span className="flex w-28 gap-0.75" role="img" aria-label={isStopped ? "Declined" : `Step: ${now?.label}`}>
      {steps.map(({ label, role, state }) => (
        <span
          key={label}
          className="h-1.5 flex-1 rounded-full"
          style={{ background: isStopped ? (state === "next" ? "#e2e6e8" : "#b9c1c6") : state === "next" ? "#e2e6e8" : ROLES[role].color }}
        />
      ))}
    </span>
  )
}

export const TrailSteps = ({ steps }: { steps: StepState[] }) => (
  <ol className="grid grid-cols-6 gap-1.5">
    {steps.map(({ label, role, state }) => (
      <li key={label} className={clsx("text-[12px] leading-tight sm:text-[13px]", state === "next" && "text-muted")} aria-current={state === "now" ? "step" : undefined}>
        <span
          className="mb-2 block h-1.5 rounded-full transition-colors duration-500"
          style={{ background: state === "next" ? "#e2e6e8" : ROLES[role].color }}
        />
        <span className={clsx("hidden sm:block", state === "now" && "!block whitespace-nowrap font-semibold")}>{label}</span>
      </li>
    ))}
  </ol>
)

const roleOf = ({ role, type }: TrailEvent) => (type === "ESCALATED" || !role ? null : ROLES[role])

export const Trail = ({ events, onPhoto }: { events: TrailEvent[]; onPhoto?: (images: string[], index: number) => void }) => (
  <ol>
    {events.map((event, index) => {
      const role = roleOf(event)
      const color = role?.color ?? "#b4232c"
      const next = events[index + 1]
      const isLast = !next
      return (
        <li key={event.id} className="relative flex gap-4 pb-6 last:pb-0">
          {!isLast && (
            <span
              className="absolute bottom-0 left-[7px] top-4 w-0.5 origin-top animate-[trail-draw_0.4s_ease-out_both]"
              style={{ background: color, animationDelay: `${index * 60}ms` }}
              aria-hidden
            />
          )}
          <span
            className={clsx("relative mt-0.5 size-4 shrink-0 rounded-full border-[3px] border-white", isLast && "animate-[trail-now_2.4s_ease-in-out_3]")}
            style={{ background: color, boxShadow: `0 0 0 1.5px ${color}` }}
            aria-hidden
          />
          <div className="min-w-0 grow">
            <p className="font-medium leading-tight">{EVENTS[event.type]}</p>
            <p className="mt-1 text-[13px] text-muted">
              {[event.actor?.username, role?.name].filter(Boolean).join(", ")}
              {(event.actor || role) && <br />}
              <time dateTime={event.createdAt}>{dateTime(event.createdAt)}</time>
            </p>
            {event.note && <p className="mt-2 whitespace-pre-line text-sm leading-relaxed [overflow-wrap:anywhere]">{event.note}</p>}
            {Boolean(event.images?.length) && (
              <div className="mt-2 flex flex-wrap gap-2">
                {event.images!.map((image, photo) => (
                  <button key={image} type="button" onClick={() => onPhoto?.(event.images!, photo)} aria-label="Open photo">
                    <img src={image} alt="" loading="lazy" className="size-16 rounded-lg object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </li>
      )
    })}
  </ol>
)

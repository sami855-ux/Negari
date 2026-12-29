import clsx from "clsx"
import { Check, Pause, TriangleAlert } from "lucide-react"
import { ROLES, type StepState, dateTime, eventTitle } from "@/lib/format"
import type { TrailEvent } from "@/lib/types"

export const TrailSteps = ({ steps, rest = "#fff", labels }: { steps: StepState[]; rest?: string; labels?: boolean }) => (
  <ol className="grid grid-cols-6 gap-1.5">
    {steps.map(({ label, role, state }) => (
      <li key={label} className={clsx("text-sm leading-tight", state === "next" && "opacity-60")} aria-current={state === "now" ? "step" : undefined}>
        <span className="block h-1.5 rounded-full transition-colors duration-500" style={{ background: state === "next" ? rest : ROLES[role].color }} />
        <span className={clsx(labels ? "mt-2.5 hidden sm:block" : "sr-only", labels && state === "now" && "!block whitespace-nowrap font-semibold")}>{label}</span>
      </li>
    ))}
  </ol>
)

const BAD = ["ALERTED", "ESCALATED", "PARTNER_DECLINED"]
const looksOf = ({ role, type, label }: TrailEvent) => {
  if (BAD.includes(type) || (!role && !label)) return { color: "var(--color-danger)", Icon: TriangleAlert, who: null }
  if (type === "HELD") return { color: "var(--color-warn)", Icon: Pause, who: role && ROLES[role].name }
  // Partners have no account and no role, so their steps carry their name.
  if (!role) return { color: ROLES[type === "MOVED" ? "OFFICER" : "WORKER"].color, Icon: Check, who: type === "MOVED" ? null : label }
  return { color: ROLES[role].color, Icon: Check, who: ROLES[role].name }
}

type Props = { events: TrailEvent[]; next?: StepState[]; onPhoto?: (images: string[], index: number) => void }

/** Everything that happened, then the steps that are still to come. */
export const Trail = ({ events, next = [], onPhoto }: Props) => (
  <ol>
    {events.map((event, index) => {
      const { color, Icon, who } = looksOf(event)
      const hasLine = index < events.length - 1 || next.length > 0
      return (
        <li key={event.id} className="relative flex gap-4 pb-6 last:pb-0">
          {hasLine && (
            <span
              className="absolute bottom-1 left-[13px] top-8 w-0.5 origin-top animate-[trail-draw_0.4s_ease-out_both] rounded-full"
              style={{ background: index < events.length - 1 ? color : "#dde2e4", animationDelay: `${index * 60}ms` }}
              aria-hidden
            />
          )}
          <span className="grid size-7 shrink-0 place-items-center rounded-full text-white" style={{ background: color }} aria-hidden>
            <Icon className="size-4" strokeWidth={2.75} />
          </span>
          <div className="min-w-0 grow pt-0.5">
            <p className="flex flex-wrap items-baseline justify-between gap-x-3">
              <span className="font-semibold">{eventTitle(event)}</span>
              <time dateTime={event.createdAt} className="text-sm text-muted">
                {dateTime(event.createdAt)}
              </time>
            </p>
            <p className="text-sm text-muted">{[event.actor?.username, who].filter(Boolean).join(", ")}</p>
            {event.note && <p className="mt-1.5 whitespace-pre-line leading-relaxed [overflow-wrap:anywhere]">{event.note}</p>}
            {Boolean(event.images?.length) && (
              <div className="mt-2.5 flex flex-wrap gap-2">
                {event.images!.map((image, photo) => (
                  <button key={image} type="button" onClick={() => onPhoto?.(event.images!, photo)} aria-label="Open photo" className="rounded-2xl">
                    <img src={image} alt="" loading="lazy" className="size-18 rounded-2xl object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </li>
      )
    })}
    {next.map(({ label }, index) => (
      <li key={label} className="relative flex gap-4 pb-6 text-muted last:pb-0">
        {index < next.length - 1 && <span className="absolute bottom-1 left-[13px] top-8 w-0.5 rounded-full bg-[#dde2e4]" aria-hidden />}
        <span className="size-7 shrink-0 rounded-full border-2 border-[#dde2e4]" aria-hidden />
        <p className="pt-0.5">{label}</p>
      </li>
    ))}
  </ol>
)

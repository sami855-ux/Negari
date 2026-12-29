import clsx from "clsx"
import { CircleAlert } from "lucide-react"
import { type ReactNode, createElement } from "react"
import { CATEGORY_ICONS } from "@/components/report/icons"
import { ROLES, type StepState, trailSteps } from "@/lib/format"
import type { Report } from "@/lib/types"

const GAP = 13
const point = (degrees: number, radius: number) => {
  const angle = ((degrees - 90) * Math.PI) / 180
  return `${(50 + radius * Math.cos(angle)).toFixed(2)} ${(50 + radius * Math.sin(angle)).toFixed(2)}`
}
const arc = (index: number, radius: number) =>
  `M${point(index * 60 + GAP / 2, radius)}A${radius} ${radius} 0 0 1 ${point((index + 1) * 60 - GAP / 2, radius)}`

type ArcsProps = { steps: StepState[]; width?: number; rest?: string; still?: string; className?: string }

/** Six arcs, one per step, starting at the top. Each wears the color of whoever does the step. */
export const Arcs = ({ steps, width = 5.5, rest = "#dde2e4", still, className }: ArcsProps) => (
  <svg viewBox="0 0 100 100" className={className} fill="none" strokeWidth={width} strokeLinecap="round" aria-hidden>
    {steps.map(({ role, state }, index) => (
      <path key={index} d={arc(index, 50 - width / 2)} className="transition-[stroke] duration-500" stroke={state === "next" ? rest : (still ?? ROLES[role].color)} />
    ))}
  </svg>
)

export const Thumb = ({ report, className, children }: { report: Pick<Report, "images" | "category">; className?: string; children?: ReactNode }) => (
  <span className={clsx("grid shrink-0 place-items-center overflow-hidden bg-field text-ink", className)}>
    {report.images[0] ? (
      <img src={report.images[0]} alt="" loading="lazy" className="size-full object-cover" />
    ) : (
      createElement(CATEGORY_ICONS[report.category?.icon ?? ""] ?? CircleAlert, { className: "size-[38%]", strokeWidth: 1.75, "aria-hidden": true })
    )}
    {children}
  </span>
)

type RingReport = Pick<Report, "status" | "worker" | "confirmedAt" | "images" | "category">

/** The way of a report around its picture. */
export const Ring = ({ report, className = "size-14.5" }: { report: RingReport; className?: string }) => {
  const steps = trailSteps(report)
  const isStopped = report.status === "REJECTED"
  return (
    <span className={clsx("relative block shrink-0", className)} role="img" aria-label={isStopped ? "Declined" : `Step: ${steps.find(({ state }) => state === "now")?.label}`}>
      <Arcs steps={steps} still={isStopped ? "#a9b2b7" : undefined} className="absolute inset-0 size-full" />
      <Thumb report={report} className="absolute inset-[13%] rounded-full" />
    </span>
  )
}

/** A large picture for cards. Without a photo the ring takes its place. */
export const Cover = ({ report, className, ring = "size-28" }: { report: RingReport; className?: string; ring?: string }) =>
  report.images.length ? (
    <Thumb report={report} className={className} />
  ) : (
    <span className={clsx("grid place-items-center overflow-hidden bg-field", className)}>
      <Ring report={report} className={ring} />
    </span>
  )

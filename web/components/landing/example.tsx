"use client"

import clsx from "clsx"
import { Construction, RotateCcw } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { StatusTag } from "@/components/ui/bits"
import { ROLES } from "@/lib/format"
import type { Role, Status } from "@/lib/types"

type Step = { title: string; who: string; role: Role; time: string; status: Status; note?: string }

const STEPS: Step[] = [
  { title: "Reported", who: "Hana, resident", role: "CITIZEN", time: "8:12", status: "PENDING", note: "The hole is in the right lane and cars swerve around it." },
  { title: "Verified", who: "Dawit, officer", role: "OFFICER", time: "8:40", status: "VERIFIED" },
  { title: "Given to a worker", who: "Dawit, officer", role: "OFFICER", time: "8:41", status: "VERIFIED" },
  { title: "Work started", who: "Abebe, worker", role: "WORKER", time: "10:05", status: "IN_PROGRESS" },
  { title: "Fixed", who: "Abebe, worker", role: "WORKER", time: "14:30", status: "RESOLVED", note: "Filled and rolled. The lane is open again." },
  { title: "Confirmed", who: "Hana, resident", role: "CITIZEN", time: "17:58", status: "RESOLVED" },
]
const PACE = 1150

export const ExampleReport = () => {
  const [step, setStep] = useState(STEPS.length - 1)
  const card = useRef<HTMLDivElement>(null)
  const played = useRef(false)
  const last = STEPS.length - 1

  useEffect(() => {
    if (!card.current || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting || played.current) return
        played.current = true
        setStep(0)
      },
      { threshold: 0.4 }
    )
    observer.observe(card.current)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!played.current || step >= last) return
    const timer = setTimeout(() => setStep(step + 1), PACE)
    return () => clearTimeout(timer)
  }, [last, step])

  return (
    <div ref={card} className="card p-5 shadow-[0_24px_60px_-28px_rgb(20_24_27/0.28)] sm:p-7">
      <div className="mb-6 flex items-start gap-3.5">
        <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-[#8a5a2b1a] text-[#8a5a2b]">
          <Construction className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 grow">
          <p className="font-semibold leading-snug">Deep pothole by the bus stop</p>
          <p className="mt-0.5 text-sm text-muted">An example, start to finish</p>
        </div>
        <StatusTag status={STEPS[step].status} />
      </div>
      <ol>
        {STEPS.map(({ title, who, role, time, note }, index) => {
          const isDone = index <= step
          const { color } = ROLES[role]
          return (
            <li key={title} className="relative flex gap-4 pb-5 last:pb-0">
              {index < last && (
                <span className="absolute bottom-0 left-[7px] top-4 w-0.5 bg-line" aria-hidden>
                  <span
                    className="block size-full origin-top transition-transform duration-700 ease-out"
                    style={{ background: color, transform: `scaleY(${index < step ? 1 : 0})` }}
                  />
                </span>
              )}
              <span
                className="relative mt-0.5 size-4 shrink-0 rounded-full border-[3px] border-white transition-[background-color,box-shadow] duration-500"
                style={{ background: isDone ? color : "#d3d9dc", boxShadow: `0 0 0 1.5px ${isDone ? color : "#d3d9dc"}` }}
                aria-hidden
              />
              <div className={clsx("min-w-0 grow transition-opacity duration-500", !isDone && "opacity-45")}>
                <p className="flex items-baseline justify-between gap-3">
                  <span className="font-medium leading-tight">{title}</span>
                  <span className="text-[13px] tabular-nums text-muted">{time}</span>
                </p>
                <p className="mt-0.5 text-[13px] text-muted">{who}</p>
                {note && <p className="mt-1.5 text-sm leading-relaxed">{note}</p>}
              </div>
            </li>
          )
        })}
      </ol>
      <button
        type="button"
        onClick={() => {
          played.current = true
          setStep(0)
        }}
        disabled={step < last}
        className="mt-5 inline-flex items-center gap-2 text-sm font-medium text-muted transition-opacity hover:text-ink disabled:opacity-0"
      >
        <RotateCcw className="size-3.5" aria-hidden />
        Play again
      </button>
    </div>
  )
}

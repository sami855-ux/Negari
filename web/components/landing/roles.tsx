"use client"

import clsx from "clsx"
import Image, { type StaticImageData } from "next/image"
import { type KeyboardEvent, useRef, useState } from "react"
import { ROLES } from "@/lib/format"
import type { Role } from "@/lib/types"
import admin from "@/public/screens/admin.webp"
import citizen from "@/public/screens/citizen.webp"
import officer from "@/public/screens/officer.webp"
import worker from "@/public/screens/worker.webp"

type Side = { role: Role; title: string; text: string; image: StaticImageData; alt: string; isPhone?: boolean }

const SIDES: Side[] = [
  {
    role: "CITIZEN",
    title: "Report it in about a minute",
    text: "Take a photo, mark the place and send it. If a neighbor was faster, add your voice to their report instead.",
    image: citizen,
    alt: "The home screen of a resident with their open reports",
    isPhone: true,
  },
  {
    role: "OFFICER",
    title: "Only what happens in your area",
    text: "Check what comes in, ask for details, give it to the right worker and see at once what runs late.",
    image: officer,
    alt: "The overview of an officer with the reports of one area",
  },
  {
    role: "WORKER",
    title: "A clear list for the day",
    text: "Tasks in the order they are due, the way to the place, and a photo when the work is done.",
    image: worker,
    alt: "The task list of a worker",
    isPhone: true,
  },
  {
    role: "ADMIN",
    title: "The whole city on one page",
    text: "Draw regions, invite staff, decide what each role can do and see where reports get stuck.",
    image: admin,
    alt: "The overview of an administrator",
  },
]

export const Roles = () => {
  const [active, setActive] = useState(0)
  const tabs = useRef<(HTMLButtonElement | null)[]>([])
  const side = SIDES[active]
  const move = (event: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key]
    if (!step) return
    const next = (active + step + SIDES.length) % SIDES.length
    setActive(next)
    tabs.current[next]?.focus()
  }
  return (
    <div data-role={side.role}>
      <div role="tablist" aria-label="Role" onKeyDown={move} className="-mx-5 mb-4 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:mx-0 sm:px-0">
        {SIDES.map(({ role }, index) => (
          <button
            key={role}
            ref={(element) => {
              tabs.current[index] = element
            }}
            type="button"
            role="tab"
            id={`tab-${role}`}
            aria-selected={index === active}
            aria-controls="role-panel"
            tabIndex={index === active ? 0 : -1}
            onClick={() => setActive(index)}
            className={clsx(
              "flex h-11 shrink-0 items-center gap-2.5 rounded-lg px-4 font-medium transition-colors",
              index === active ? "bg-role text-white" : "text-muted hover:bg-wash hover:text-ink"
            )}
          >
            <span className="size-2.5 rounded-full" style={{ background: index === active ? "#fff" : ROLES[role].color }} />
            {ROLES[role].name}
          </button>
        ))}
      </div>
      <div
        role="tabpanel"
        id="role-panel"
        aria-labelledby={`tab-${side.role}`}
        className="grid grid-cols-1 overflow-hidden rounded-2xl bg-role-deep text-white transition-colors duration-500 md:h-[33rem] md:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]"
      >
        <div key={side.role} className="animate-rise self-end p-7 sm:p-10">
          <h3 className="text-[28px] font-semibold leading-[1.15]">{side.title}</h3>
          <p className="mt-3 text-[17px] leading-relaxed text-white/80">{side.text}</p>
        </div>
        <div className={clsx("relative overflow-hidden px-6 md:h-full md:px-0", side.isPhone ? "pt-2 md:grid md:place-items-start md:justify-center md:pt-12" : "pt-2 md:pl-4 md:pt-12")}>
          <Image
            key={side.role}
            src={side.image}
            alt={side.alt}
            sizes={side.isPhone ? "300px" : "(min-width: 768px) 900px, 90vw"}
            priority={active === 0}
            className={clsx(
              "animate-rise shadow-2xl",
              side.isPhone ? "mx-auto w-[17rem] rounded-t-[1.75rem] border-x-[6px] border-t-[6px] border-black/60 max-md:max-h-100 max-md:object-cover max-md:object-top" : "w-full rounded-tl-xl max-md:rounded-t-xl md:w-[62rem] md:max-w-none"
            )}
          />
        </div>
      </div>
    </div>
  )
}

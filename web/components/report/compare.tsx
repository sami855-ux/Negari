"use client"

import { ChevronsLeftRight } from "lucide-react"
import { useState } from "react"

const label = "pointer-events-none absolute bottom-3 rounded-full bg-ink/75 px-3 py-1 text-sm font-medium text-white"

/** The problem and the finished work in one picture, with a line between them to move. */
export const Compare = ({ before, after }: { before: string; after: string }) => {
  const [at, setAt] = useState(50)
  return (
    <div className="relative aspect-[4/3] select-none overflow-hidden rounded-3xl bg-press has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-role">
      <img src={after} alt="After the work" className="absolute inset-0 size-full object-cover" draggable={false} />
      <img src={before} alt="Before the work" className="absolute inset-0 size-full object-cover" style={{ clipPath: `inset(0 ${100 - at}% 0 0)` }} draggable={false} />
      <span className={`${label} left-3 transition-opacity ${at < 18 ? "opacity-0" : ""}`}>Before</span>
      <span className={`${label} right-3 transition-opacity ${at > 82 ? "opacity-0" : ""}`}>After</span>
      <span className="pointer-events-none absolute inset-y-0 w-1 -translate-x-1/2 bg-white" style={{ left: `${at}%` }} aria-hidden>
        <span className="absolute left-1/2 top-1/2 grid size-12 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white text-ink shadow-float">
          <ChevronsLeftRight className="size-5" />
        </span>
      </span>
      <input
        type="range"
        min={0}
        max={100}
        value={at}
        onChange={(event) => setAt(Number(event.target.value))}
        aria-label="Compare before and after"
        className="absolute inset-0 size-full cursor-ew-resize opacity-0"
      />
    </div>
  )
}

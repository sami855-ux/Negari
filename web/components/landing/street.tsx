"use client"

import { Check, Construction, Droplets, Lightbulb, type LucideIcon, RotateCcw } from "lucide-react"
import { useEffect, useState } from "react"
import { Arcs } from "@/components/ring"
import type { Role } from "@/lib/types"

const WIDTH = 1440
const HEIGHT = 560
const GROUND = 440

type Problem = { title: string; icon: LucideIcon; x: number; y: number; stop: number; place: string }

const PROBLEMS: Problem[] = [
  { title: "Dark street light", icon: Lightbulb, x: 452, y: 236, stop: 268, place: "-translate-x-7" },
  { title: "Deep pothole", icon: Construction, x: 742, y: 392, stop: 540, place: "-translate-x-1/2" },
  { title: "Burst pipe", icon: Droplets, x: 1012, y: 392, stop: 818, place: "flex-row-reverse -translate-x-[calc(100%-1.75rem)]" },
]
const STAGES: { text: string; steps: number; wait: number }[] = [
  { text: "Reported", steps: 1, wait: 1500 },
  { text: "Worker is on it", steps: 4, wait: 2300 },
  { text: "Fixed", steps: 6, wait: 1100 },
]
const FIXED = 2
const WHO: Role[] = ["CITIZEN", "OFFICER", "OFFICER", "WORKER", "WORKER", "CITIZEN"]
const START = [0, 0, 0]
const OUTSIDE = -240

type Building = { x: number; width: number; height: number; roof?: "step" | "tilt" | "mast" }

const FAR: Building[] = [
  { x: -10, width: 96, height: 318 },
  { x: 118, width: 78, height: 262, roof: "mast" },
  { x: 214, width: 112, height: 204, roof: "step" },
  { x: 352, width: 74, height: 158 },
  { x: 498, width: 92, height: 124, roof: "tilt" },
  { x: 640, width: 70, height: 146 },
  { x: 760, width: 104, height: 112, roof: "step" },
  { x: 900, width: 76, height: 152 },
  { x: 1046, width: 96, height: 186, roof: "tilt" },
  { x: 1168, width: 84, height: 246, roof: "mast" },
  { x: 1278, width: 104, height: 296, roof: "step" },
  { x: 1398, width: 60, height: 338 },
]
const NEAR: Building[] = [
  { x: 40, width: 118, height: 226, roof: "step" },
  { x: 172, width: 132, height: 140 },
  { x: 318, width: 86, height: 96, roof: "tilt" },
  { x: 556, width: 104, height: 84 },
  { x: 676, width: 92, height: 66, roof: "tilt" },
  { x: 836, width: 112, height: 92 },
  { x: 1090, width: 96, height: 112, roof: "tilt" },
  { x: 1198, width: 134, height: 168, roof: "step" },
  { x: 1344, width: 120, height: 232 },
]

const roofOf = ({ x, width, height, roof }: Building) => {
  const top = GROUND - height
  if (roof === "step") return `M${x + width * 0.22} ${top}v-20h${width * 0.56}v20z`
  if (roof === "tilt") return `M${x} ${top}v-26l${width} 26z`
  if (roof === "mast") return `M${x + width / 2 - 2} ${top}v-44h4v44z`
  return ""
}

const windowsOf = (building: Building, index: number) => {
  const columns = Math.floor((building.width - 16) / 22)
  const rows = Math.floor((building.height - 24) / 30)
  const left = building.x + (building.width - columns * 22 + 10) / 2
  return Array.from({ length: columns * rows }, (_, spot) => {
    const [column, row] = [spot % columns, Math.floor(spot / columns)]
    return { x: left + column * 22, y: GROUND - building.height + 18 + row * 30, light: (index * 5 + column * 7 + row * 11) % 9 }
  })
}

const City = ({ buildings, fill, glass, lit }: { buildings: Building[]; fill: string; glass: string; lit: number }) => (
  <g>
    {buildings.map((building, index) => (
      <g key={building.x}>
        <rect x={building.x} y={GROUND - building.height} width={building.width} height={building.height} rx="3" fill={fill} />
        <path d={roofOf(building)} fill={fill} />
        {windowsOf(building, index).map(({ x, y, light }) => (
          <rect key={`${x} ${y}`} x={x} y={y} width="10" height="14" rx="2" fill={light <= lit ? "#ffd98a" : glass} className="transition-[fill] duration-1000" />
        ))}
      </g>
    ))}
  </g>
)

const Tree = ({ x, size }: { x: number; size: number }) => (
  <g transform={`translate(${x} ${GROUND + 6}) scale(${size})`}>
    <rect x="-3" y="-44" width="6" height="44" rx="2" fill="#06351f" />
    <circle cy="-66" r="32" fill="#0f7a4c" />
    <circle cx="-20" cy="-50" r="21" fill="#0f7a4c" />
    <circle cx="21" cy="-48" r="19" fill="#0f7a4c" />
    <circle cx="-9" cy="-75" r="15" fill="#18925e" />
  </g>
)

const Wheel = ({ x }: { x: number }) => (
  <g transform={`translate(${x} 0)`}>
    <circle r="15" fill="#04140d" />
    <circle r="6.5" fill="#c9d3ce" />
  </g>
)

const Truck = ({ x, isWorking }: { x: number; isWorking: boolean }) => (
  <g className="transition-transform duration-[1400ms] ease-in-out" style={{ transform: `translate(${x}px, 494px)` }}>
    <ellipse cx="88" cy="15" rx="98" ry="5" fill="#000" opacity=".25" />
    <path d="M0 -44h104v40H4a4 4 0 0 1-4-4z" fill="#a84a08" />
    <path d="M0 -50h104v10H0z" fill="#e06a14" />
    <path d="M14 -50l12-26 12 26zM40 -50l12-26 12 26z" fill="#ff8a34" />
    <path d="M20 -62h12l2 6H18zM46 -62h12l2 6H44z" fill="#fff" />
    <path d="M108 -80h34q8 0 12 8l14 28q8 4 8 14v24a4 4 0 0 1-4 4h-64z" fill="#e06a14" />
    <path d="M118 -70h22q4 0 6 4l11 24h-39z" fill="#dff1ff" />
    <rect x="166" y="-32" width="10" height="11" rx="3" fill="#ffe7a8" />
    <rect x="116" y="-89" width="22" height="9" rx="4" fill="#ffc53d" className={isWorking ? "animate-pulse" : undefined} />
    <Wheel x={36} />
    <Wheel x={140} />
  </g>
)

const Bus = ({ x }: { x: number }) => (
  <g className="transition-transform duration-[2600ms] ease-out" style={{ transform: `translate(${x}px, 538px)` }}>
    <ellipse cx="104" cy="15" rx="114" ry="5" fill="#000" opacity=".3" />
    <path d="M194 -40l170 22v40H194z" fill="url(#beam)" />
    <path d="M0 -34v-46q0 -16 16 -16h132q14 0 22 12l24 34q12 3 12 16z" fill="#fff" />
    <path d="M0 -38h206v28a8 8 0 0 1-8 8H8a8 8 0 0 1-8-8z" fill="#1d5fd6" />
    <path d="M14 -82h34v30H14zM56 -82h34v30H56zM98 -82h34v30H98zM140 -82h9q8 0 13 7l16 23h-38z" fill="#123b2a" />
    <path d="M58 -30h34v26H58z" fill="#174fb5" />
    <rect x="195" y="-31" width="11" height="11" rx="3" fill="#ffe7a8" />
    <Wheel x={44} />
    <Wheel x={164} />
  </g>
)

/** A street at night. Three things are broken, and each one is fixed while you watch, or when you click it. */
export const Street = ({ className = "w-[max(100%,46rem)]" }: { className?: string }) => {
  const [stages, setStages] = useState(START)
  const [focus, setFocus] = useState(0)
  const [stop, setStop] = useState(OUTSIDE)
  const [run, setRun] = useState(0)
  const isDone = stages.every((stage) => stage === FIXED)
  const [light, hole, pipe] = stages
  const stage = stages[focus]

  useEffect(() => {
    if (isDone) return
    const timer = setTimeout(() => {
      if (stage === FIXED) setFocus(stages.findIndex((other) => other < FIXED))
      else {
        setStop(PROBLEMS[focus].stop)
        setStages(stages.map((other, index) => (index === focus ? other + 1 : other)))
      }
    }, STAGES[stage].wait)
    return () => clearTimeout(timer)
  }, [stages, focus, stage, isDone])

  const lit = stages.filter((other) => other === FIXED).length

  return (
    <>
      <div className={`absolute bottom-0 left-1/2 -translate-x-1/2 ${className}`} style={{ aspectRatio: `${WIDTH} / ${HEIGHT}` }}>
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="absolute inset-0 size-full" aria-hidden>
          <defs>
            <linearGradient id="cone" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#ffe9a8" stopOpacity=".75" />
              <stop offset="1" stopColor="#ffe9a8" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="beam" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#ffe9a8" stopOpacity=".5" />
              <stop offset="1" stopColor="#ffe9a8" stopOpacity="0" />
            </linearGradient>
            <radialGradient id="glow">
              <stop offset="0" stopColor="#ffe9a8" stopOpacity=".9" />
              <stop offset="1" stopColor="#ffe9a8" stopOpacity="0" />
            </radialGradient>
          </defs>

          <City buildings={FAR} fill="#0d5f3d" glass="#147049" lit={lit - 1} />
          <City buildings={NEAR} fill="#094b2f" glass="#0f6340" lit={lit} />
          <Tree x={300} size={1} />
          <Tree x={520} size={0.72} />
          <Tree x={806} size={0.9} />
          <Tree x={1070} size={0.8} />
          <Tree x={1190} size={1.1} />

          <rect y={GROUND} width={WIDTH} height="28" fill="#12704a" />
          <rect y={GROUND + 28} width={WIDTH} height="5" fill="#1d8a5e" />
          <rect y={GROUND + 33} width={WIDTH} height="100" fill="#0c3626" />
          <path d={`M0 517H${WIDTH}`} stroke="#4f7f6a" strokeWidth="4" strokeDasharray="46 34" />

          <g className="transition-opacity duration-500" opacity={light === FIXED ? 1 : 0}>
            <path d="M438 262h28l104 252H334z" fill="url(#cone)" />
            <circle cx="452" cy="262" r="58" fill="url(#glow)" />
          </g>
          <path d="M396 452V282q0-32 32-32h12" fill="none" stroke="#031a10" strokeWidth="8" strokeLinecap="round" />
          <rect x="386" y="438" width="20" height="16" rx="3" fill="#031a10" />
          <path d="M432 246h40q4 14 -6 16h-28q-10 -2 -6 -16z" fill="#031a10" />
          <rect x="438" y="259" width="28" height="6" rx="3" fill={light === FIXED ? "#fff3cf" : "#3b5a4b"} />

          <path d="M742 396v124" stroke="#fff" strokeWidth="2" strokeDasharray="2 7" strokeLinecap="round" className="transition-opacity duration-500" opacity={hole === FIXED ? 0 : 0.7} />
          <g className="transition-opacity duration-500" opacity={hole === FIXED ? 0 : 1}>
            <path d="M676 538q6-15 32-12 20-8 42 0 30-4 44 8 20 10-6 17-24 8-52 3-36 5-52-4-12-5-8-12z" fill="#02120b" />
            <path d="M690 548q50 10 104-1" fill="none" stroke="#1f5a41" strokeWidth="4" strokeLinecap="round" />
            <path d="M676 540l-20-5-10 5M800 534l16-7 14 3M746 524l-5-9 8-6" fill="none" stroke="#02120b" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          </g>
          <path d="M676 526h126l8 25H668z" fill="#15432f" className="transition-opacity duration-700" opacity={hole === FIXED ? 1 : 0} />

          <g>
            <path d="M1004 452v-26q0-8 8-8t8 8v26z" fill="#8fa69b" />
            <rect x="996" y="430" width="32" height="8" rx="4" fill="#c9d8d0" />
            <circle cx="1012" cy="414" r="7" fill="#1d5fd6" />
            <g className="transition-opacity duration-500" opacity={pipe === FIXED ? 0 : 1} fill="none" strokeLinecap="round">
              {["M1028 434q40-44 62 50", "M1028 434q22-62 36 48", "M996 434q-22-60-34 48", "M996 434q-38-46-58 50"].map((path, index) => (
                <g key={path}>
                  <path d={path} stroke="#7cc4f2" strokeWidth="6" opacity=".55" />
                  <path d={path} stroke="#e4f5ff" strokeWidth="3" strokeDasharray="12 16" className="animate-flow" style={{ animationDelay: `${index * -110}ms` }} />
                </g>
              ))}
            </g>
            <ellipse cx="1014" cy="488" rx="102" ry="10" fill="#4aa3dd" className="origin-center transition-[scale,opacity] duration-1000 [transform-box:fill-box]" style={{ scale: pipe === FIXED ? 0.2 : 1, opacity: pipe === FIXED ? 0 : 0.75 }} />
          </g>

          <Truck key={`truck ${run}`} x={isDone ? WIDTH + 60 : stop} isWorking={stage === 1} />
          <Bus key={`bus ${run}`} x={isDone ? 618 : -620} />
        </svg>

        {PROBLEMS.map(({ title, icon: Icon, x, y, place }, index) => {
          const { text, steps } = STAGES[stages[index]]
          const isFixed = stages[index] === FIXED
          const isOpen = index === focus && !isDone
          return (
            <button
              key={title}
              type="button"
              disabled={isFixed}
              onClick={() => {
                setFocus(index)
                setStop(PROBLEMS[index].stop)
                setStages(stages.map((other, at) => (at === index ? Math.max(other, 1) : other)))
              }}
              aria-label={`${title}, ${text.toLowerCase()}`}
              className={`absolute flex ${place} -translate-y-full items-center rounded-full bg-white p-1.5 text-left text-ink shadow-float transition-[scale] duration-200 enabled:hover:scale-105`}
              style={{ left: `${(x / WIDTH) * 100}%`, top: `${(y / HEIGHT) * 100}%`, zIndex: isOpen ? 1 : 0 }}
            >
              <span className="relative grid size-11 shrink-0 place-items-center">
                <Arcs steps={WHO.map((role, at) => ({ label: String(at), role, state: at < steps ? "done" : "next" }))} width={7} className="absolute inset-0 size-full" />
                {isFixed ? <Check className="size-4.5 animate-pop text-role" strokeWidth={3} /> : <Icon className="size-4.5" />}
              </span>
              <span className={`grid transition-[grid-template-columns] duration-300 ${isOpen ? "grid-cols-[1fr]" : "grid-cols-[0fr]"}`}>
                <span className="overflow-hidden whitespace-nowrap">
                  <span className="block px-3 text-[15px] font-semibold leading-tight">{title}</span>
                  <span className="block px-3 text-sm leading-tight text-muted">{text}</span>
                </span>
              </span>
            </button>
          )
        })}
      </div>

      {isDone && (
        <button
          type="button"
          onClick={() => {
            setStages(START)
            setFocus(0)
            setStop(OUTSIDE)
            setRun(run + 1)
          }}
          aria-label="Play again"
          title="Play again"
          className="absolute bottom-5 left-5 grid size-11 animate-fade place-items-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25"
        >
          <RotateCcw className="size-4.5" aria-hidden />
        </button>
      )}
    </>
  )
}

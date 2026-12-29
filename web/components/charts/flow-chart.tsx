"use client"

import { type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from "react"
import { date } from "@/lib/format"

export type Day = { day: string; received: number; resolved: number }

const SERIES = [
  { key: "received", label: "Received", color: "#1d5fd6" },
  { key: "resolved", label: "Fixed", color: "#0b7a4b" },
] as const
const HEIGHT = 300
const PAD = { top: 12, right: 12, bottom: 26, left: 32 }

const niceTop = (max: number) => {
  const step = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000].find((size) => size * 4 >= max) ?? Math.ceil(max / 4)
  return step * 4
}
/** A curve through every point that never swings above or below its neighbors. */
const curve = (points: [number, number][]) =>
  points
    .map(([x, y], index) => {
      if (!index) return `M${x.toFixed(1)} ${y.toFixed(1)}`
      const slope = (at: number) => {
        const before = points[at - 1]
        const after = points[at + 1]
        const here = points[at]
        if (!before || !after || (here[1] - before[1]) * (after[1] - here[1]) <= 0) return 0
        const [first, second] = [(here[1] - before[1]) / (here[0] - before[0]), (after[1] - here[1]) / (after[0] - here[0])]
        return (2 * first * second) / (first + second)
      }
      const [lastX, lastY] = points[index - 1]
      const third = (x - lastX) / 3
      return `C${(lastX + third).toFixed(1)} ${(lastY + slope(index - 1) * third).toFixed(1)} ${(x - third).toFixed(1)} ${(y - slope(index) * third).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`
    })
    .join("")

const short = (day: string) => new Intl.DateTimeFormat("en", { day: "numeric", month: "short" }).format(new Date(`${day}T00:00`))

export const FlowChart = ({ data }: { data: Day[] }) => {
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(640)
  const [active, setActive] = useState<number | null>(null)

  useEffect(() => {
    if (!box.current) return
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(280, entry.contentRect.width)))
    observer.observe(box.current)
    return () => observer.disconnect()
  }, [])

  const top = niceTop(Math.max(1, ...data.flatMap(({ received, resolved }) => [received, resolved])))
  const plot = { width: width - PAD.left - PAD.right, height: HEIGHT - PAD.top - PAD.bottom }
  const x = (index: number) => PAD.left + (index / Math.max(1, data.length - 1)) * plot.width
  const y = (value: number) => PAD.top + plot.height * (1 - value / top)
  const line = (key: "received" | "resolved") => curve(data.map((row, index) => [x(index), y(row[key])]))
  const area = (key: "received" | "resolved") => `${line(key)}L${x(data.length - 1).toFixed(1)} ${y(0)}L${x(0).toFixed(1)} ${y(0)}Z`
  const every = Math.ceil(data.length / Math.max(2, Math.floor(width / 90)))
  const row = active === null ? null : data[active]

  const point = (event: PointerEvent<SVGSVGElement>) => {
    const { left } = event.currentTarget.getBoundingClientRect()
    const ratio = (event.clientX - left - PAD.left) / plot.width
    setActive(Math.min(data.length - 1, Math.max(0, Math.round(ratio * (data.length - 1)))))
  }
  const step = (event: KeyboardEvent) => {
    const move = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
    if (!move) return
    event.preventDefault()
    setActive((now) => Math.min(data.length - 1, Math.max(0, (now ?? data.length - 1) + move)))
  }

  return (
    <div>
      <div className="mb-4 flex gap-5 text-[15px]">
        {SERIES.map(({ key, label, color }) => (
          <span key={key} className="flex items-center gap-2">
            <span className="size-2.5 rounded-full" style={{ background: color }} />
            {label}
          </span>
        ))}
      </div>
      <div ref={box} className="relative overflow-hidden">
        <svg
          width={width}
          height={HEIGHT}
          tabIndex={0}
          role="img"
          aria-label="Reports received and fixed per day. Use the arrow keys to read each day."
          onPointerMove={point}
          onPointerLeave={() => setActive(null)}
          onBlur={() => setActive(null)}
          onKeyDown={step}
          className="block touch-pan-y"
        >
          {[0, 1, 2, 3, 4].map((tick) => {
            const value = (top / 4) * tick
            return (
              <g key={tick}>
                <line x1={PAD.left} x2={width - PAD.right} y1={y(value)} y2={y(value)} stroke="#e2e7e8" />
                <text x={PAD.left - 8} y={y(value) + 4} textAnchor="end" className="fill-muted text-[13px] tabular-nums">
                  {value.toLocaleString("en")}
                </text>
              </g>
            )
          })}
          {data.map(({ day }, index) =>
            index % every === 0 && data.length - 1 - index >= every / 2 ? (
              <text key={day} x={x(index)} y={HEIGHT - 6} textAnchor={index ? "middle" : "start"} className="fill-muted text-[13px]">
                {short(day)}
              </text>
            ) : null
          )}
          {SERIES.map(({ key, color }) => (
            <path key={key} d={area(key)} fill={color} fillOpacity="0.09" className="animate-[fade_0.5s_ease-out_0.4s_both]" />
          ))}
          {active !== null && <line x1={x(active)} x2={x(active)} y1={PAD.top} y2={PAD.top + plot.height} stroke="#9aa4aa" />}
          {SERIES.map(({ key, color }) => (
            <path
              key={`${key}${data.length}`}
              d={line(key)}
              pathLength={1}
              strokeDasharray="1"
              fill="none"
              stroke={color}
              strokeWidth="2.5"
              strokeLinejoin="round"
              strokeLinecap="round"
              className="animate-[draw_0.9s_ease-out_both]"
            />
          ))}
          {active !== null &&
            SERIES.map(({ key, color }) => <circle key={key} cx={x(active)} cy={y(data[active][key])} r="5.5" fill={color} stroke="#fff" strokeWidth="2.5" />)}
        </svg>
        {row && (
          <div
            className="pointer-events-none absolute top-2 z-10 rounded-2xl bg-white px-4 py-3 text-[15px] shadow-float"
            style={active! > data.length / 2 ? { right: width - x(active!) + 14 } : { left: x(active!) + 14 }}
            role="status"
          >
            <p className="mb-1 whitespace-nowrap text-sm text-muted">{date(`${row.day}T00:00`)}</p>
            {SERIES.map(({ key, label, color }) => (
              <p key={key} className="flex items-center gap-2 whitespace-nowrap">
                <span className="h-0.5 w-3 rounded-full" style={{ background: color }} />
                <strong className="font-semibold tabular-nums">{row[key]}</strong>
                <span className="text-muted">{label.toLowerCase()}</span>
              </p>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export const FlowTable = ({ data }: { data: Day[] }) => (
  <div className="h-83 overflow-y-auto">
    <table className="w-full text-[15px]">
      <thead className="sticky top-0 bg-fill text-left text-muted">
        <tr>
          <th className="py-2 font-medium">Day</th>
          <th className="py-2 text-right font-medium">Received</th>
          <th className="py-2 text-right font-medium">Fixed</th>
        </tr>
      </thead>
      <tbody className="tabular-nums">
        {data.toReversed().map(({ day, received, resolved }) => (
          <tr key={day}>
            <td className="py-2">{date(`${day}T00:00`)}</td>
            <td className="py-2 text-right">{received}</td>
            <td className="py-2 text-right">{resolved}</td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
)

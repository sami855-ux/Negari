"use client"

import { type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from "react"

export type Column = { key: string; label: string; short: string; value: number }

const HEIGHT = 260
const PAD = { top: 12, right: 8, bottom: 28, left: 52 }
const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 })

const niceTop = (max: number) => {
  const size = 10 ** Math.floor(Math.log10(Math.max(1, max)))
  return ([1, 2, 4, 5, 8, 10].find((step) => step * size >= max) ?? 10) * size
}

/** One value per month. The bar under the pointer says its number. */
export const Columns = ({ data, format, label }: { data: Column[]; format: (value: number) => string; label: string }) => {
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(640)
  const [active, setActive] = useState<number | null>(null)
  useEffect(() => {
    if (!box.current) return
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(260, entry.contentRect.width)))
    observer.observe(box.current)
    return () => observer.disconnect()
  }, [])

  const top = niceTop(Math.max(...data.map(({ value }) => value)))
  const plot = { width: width - PAD.left - PAD.right, height: HEIGHT - PAD.top - PAD.bottom }
  const slot = plot.width / data.length
  const bar = Math.min(24, slot - 4)
  const x = (index: number) => PAD.left + slot * (index + 0.5)
  const y = (value: number) => PAD.top + plot.height * (1 - value / top)
  const every = Math.ceil(data.length / Math.max(2, Math.floor(plot.width / 48)))
  const row = active === null ? null : data[active]

  const shape = (index: number, value: number) => {
    const [left, right, head, foot] = [x(index) - bar / 2, x(index) + bar / 2, y(value), y(0)]
    const round = Math.min(4, foot - head)
    return `M${left} ${foot}V${head + round}Q${left} ${head} ${left + round} ${head}H${right - round}Q${right} ${head} ${right} ${head + round}V${foot}Z`
  }
  const point = (event: PointerEvent<SVGSVGElement>) => {
    const { left } = event.currentTarget.getBoundingClientRect()
    setActive(Math.min(data.length - 1, Math.max(0, Math.floor((event.clientX - left - PAD.left) / slot))))
  }
  const step = (event: KeyboardEvent) => {
    const move = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
    if (!move) return
    event.preventDefault()
    setActive((now) => Math.min(data.length - 1, Math.max(0, (now ?? data.length - 1) + move)))
  }

  return (
    <div ref={box} className="relative overflow-hidden">
      <svg
        width={width}
        height={HEIGHT}
        tabIndex={0}
        role="img"
        aria-label={`${label}. Use the arrow keys to read each month.`}
        onPointerMove={point}
        onPointerLeave={() => setActive(null)}
        onBlur={() => setActive(null)}
        onKeyDown={step}
        className="block touch-pan-y"
      >
        {[0, 0.25, 0.5, 0.75, 1].map((part) => (
          <g key={part}>
            <line x1={PAD.left} x2={width - PAD.right} y1={y(top * part)} y2={y(top * part)} stroke="#e2e7e8" />
            <text x={PAD.left - 10} y={y(top * part) + 4} textAnchor="end" className="fill-muted text-[13px] tabular-nums">
              {compact.format(top * part)}
            </text>
          </g>
        ))}
        {data.map(({ key, short, value }, index) => (
          <g key={key}>
            {value > 0 && (
              <path
                d={shape(index, value)}
                className="origin-bottom animate-[rise_0.4s_ease-out_both] fill-role transition-opacity duration-150 [transform-box:fill-box]"
                style={{ animationDelay: `${index * 25}ms` }}
                opacity={active === null || active === index ? 1 : 0.35}
              />
            )}
            {(data.length - 1 - index) % every === 0 && (
              <text x={x(index)} y={HEIGHT - 6} textAnchor="middle" className="fill-muted text-[13px]">
                {short}
              </text>
            )}
          </g>
        ))}
      </svg>
      {row && (
        <div
          className="pointer-events-none absolute top-2 z-10 rounded-2xl bg-white px-4 py-3 text-[15px] shadow-float"
          style={active! >= data.length / 2 ? { right: width - x(active!) + bar } : { left: x(active!) + bar }}
          role="status"
        >
          <p className="whitespace-nowrap text-sm text-muted">{row.label}</p>
          <p className="whitespace-nowrap font-semibold tabular-nums">{format(row.value)}</p>
        </div>
      )}
    </div>
  )
}

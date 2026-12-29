"use client"

import { useEffect, useRef, useState } from "react"

const TIME = 600

/** Counts up to its value, and from the old value to a new one. */
export const Figure = ({ value }: { value: number }) => {
  const [shown, setShown] = useState(value)
  const from = useRef(0)
  useEffect(() => {
    const start = performance.now()
    const first = from.current
    const isStill = matchMedia("(prefers-reduced-motion: reduce)").matches
    let frame = 0
    const step = (now: number) => {
      const part = isStill ? 1 : Math.min(1, (now - start) / TIME)
      const next = Math.round(first + (value - first) * (1 - (1 - part) ** 3))
      from.current = next
      setShown(next)
      if (part < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [value])
  return (
    <>
      <span aria-hidden>{shown.toLocaleString("en")}</span>
      <span className="sr-only">{value.toLocaleString("en")}</span>
    </>
  )
}

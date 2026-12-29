import clsx from "clsx"
import Link from "next/link"
import type { ReactNode } from "react"

export type Bar = { key: string; label: string; value: number; text?: string; note?: string; href?: string; mark?: ReactNode; color?: string }

export const Bars = ({ rows }: { rows: Bar[] }) => {
  const max = Math.max(1, ...rows.map(({ value }) => value))
  const row = "group -mx-3 block rounded-2xl px-3 py-2"
  return (
    <ul>
      {rows.map(({ key, label, value, text, note, href, mark, color = "var(--role)" }) => {
        const content = (
          <span className="flex items-center gap-3.5">
            {mark}
            <span className="min-w-0 grow">
              <span className="mb-2 flex items-baseline justify-between gap-4 text-[15px]">
                <span className="truncate font-medium">{label}</span>
                <span className="font-semibold tabular-nums">{text ?? value.toLocaleString("en")}</span>
              </span>
              <span
                className="block h-2 min-w-1 origin-left animate-[grow_0.6s_cubic-bezier(0.2,0.7,0.2,1)_both] rounded-r-[4px] transition-[width] duration-500"
                style={{ width: `${(value / max) * 100}%`, background: value ? color : "#d6dcde" }}
              />
              {note && <span className="mt-1.5 block text-sm text-muted">{note}</span>}
            </span>
          </span>
        )
        return (
          <li key={key}>
            {href ? (
              <Link href={href} className={clsx(row, "transition-colors hover:bg-hover")}>
                {content}
              </Link>
            ) : (
              <div className={row}>{content}</div>
            )}
          </li>
        )
      })}
    </ul>
  )
}

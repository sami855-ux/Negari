import Link from "next/link"

export type Bar = { key: string; label: string; value: number; note?: string; href?: string }

export const Bars = ({ rows, color = "var(--role)" }: { rows: Bar[]; color?: string }) => {
  const max = Math.max(1, ...rows.map(({ value }) => value))
  return (
    <ul className="space-y-3">
      {rows.map(({ key, label, value, note, href }) => {
        const content = (
          <>
            <span className="mb-1.5 flex justify-between gap-4 text-sm">
              <span className="truncate">{label}</span>
              <span className="font-medium tabular-nums">{value.toLocaleString("en")}</span>
            </span>
            <span
              className="block h-2.5 origin-left rounded-r-[4px] transition-[width,filter] duration-500 group-hover:brightness-110"
              style={{ width: `${Math.max(1, (value / max) * 100)}%`, background: value ? color : "#dbe0e3" }}
            />
          </>
        )
        return (
          <li key={key} title={note}>
            {href ? (
              <Link href={href} className="group block rounded">
                {content}
              </Link>
            ) : (
              <div className="group">{content}</div>
            )}
          </li>
        )
      })}
    </ul>
  )
}

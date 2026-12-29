import clsx from "clsx"
import { CircleAlert } from "lucide-react"
import { createElement } from "react"
import type { Category } from "@/lib/types"
import { CATEGORY_ICONS } from "./icons"

export const CategoryMark = ({ category, className }: { category: Pick<Category, "icon" | "color"> | null; className?: string }) => {
  const color = category?.color ?? "#59636a"
  return (
    <span className={clsx("grid size-10 shrink-0 place-items-center rounded-lg", className)} style={{ background: `${color}1a`, color }} aria-hidden>
      {createElement(CATEGORY_ICONS[category?.icon ?? ""] ?? CircleAlert, { className: "size-[45%]" })}
    </span>
  )
}

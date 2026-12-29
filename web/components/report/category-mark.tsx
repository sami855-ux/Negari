import clsx from "clsx"
import { CircleAlert } from "lucide-react"
import { createElement } from "react"
import type { Category } from "@/lib/types"
import { CATEGORY_ICONS } from "./icons"

export const CategoryMark = ({ category, className }: { category: Pick<Category, "icon"> | null; className?: string }) => (
  <span className={clsx("grid size-11 shrink-0 place-items-center rounded-full bg-field", className)} aria-hidden>
    {createElement(CATEGORY_ICONS[category?.icon ?? ""] ?? CircleAlert, { className: "size-[45%]" })}
  </span>
)

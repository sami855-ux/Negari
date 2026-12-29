import { useGet } from "@/lib/hooks"
import { categoryName } from "@/lib/format"
import { useText } from "@/lib/i18n"
import type { Category } from "@/lib/types"
import { Skeleton, categoryIcon } from "./bits"
import { Chips } from "./chips"

/** Tapping the chosen kind again takes the choice back. */
export const Kinds = ({ value, onChange }: { value: string; onChange: (id: string) => void }) => {
  useText()
  const { data } = useGet<Category[]>("/categories", { staleTime: 10 * 60_000 })
  if (!data) return <Skeleton height={42} style={{ borderRadius: 21 }} />
  return <Chips wrap value={value} onChange={(id) => onChange(id === value ? "" : id)} options={data.map((category) => ({ key: category.id, name: categoryName(category), icon: categoryIcon(category) }))} />
}

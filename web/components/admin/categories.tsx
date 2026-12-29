"use client"

import clsx from "clsx"
import { Pencil, Plus, Tags, Trash2 } from "lucide-react"
import { type FormEvent, createElement, useState } from "react"
import { CategoryMark } from "@/components/report/category-mark"
import { CATEGORY_ICONS } from "@/components/report/icons"
import { Empty, Failed, PageHeader, Rows } from "@/components/ui/bits"
import { Button } from "@/components/ui/button"
import { Confirm, Dialog } from "@/components/ui/dialog"
import { Input } from "@/components/ui/field"
import { count } from "@/lib/format"
import { useGet, useSend } from "@/lib/hooks"
import type { Category } from "@/lib/types"

const COLORS = ["#8a5a2b", "#4d7c2f", "#1c7c9c", "#a87b00", "#b4481e", "#a8324a", "#2f7d57", "#59636a"]

const CategoryForm = ({ category, onClose }: { category: Category | null; onClose: () => void }) => {
  const [icon, setIcon] = useState(category?.icon ?? "alert")
  const [color, setColor] = useState(category?.color?.toLowerCase() ?? COLORS[0])
  const { send, isPending, fields } = useSend({ done: category ? "Category saved" : "Category added", onDone: onClose, refresh: ["/categories"] })
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const { name, description } = Object.fromEntries(new FormData(event.currentTarget))
    const body = { name, description: description || null, icon, color }
    send(category ? { path: `/categories/${category.id}`, method: "PATCH", body } : { path: "/categories", body })
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      <Input label="Name" name="name" defaultValue={category?.name} maxLength={60} required error={fields.name} />
      <Input label="What belongs here" name="description" defaultValue={category?.description ?? ""} maxLength={300} error={fields.description} />
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">Icon</legend>
        <div className="flex flex-wrap gap-2">
          {Object.entries(CATEGORY_ICONS).map(([name, Icon]) => (
            <button
              key={name}
              type="button"
              aria-pressed={icon === name}
              aria-label={name}
              onClick={() => setIcon(name)}
              className="grid size-10 place-items-center rounded-lg border border-line text-muted hover:bg-wash aria-pressed:border-role aria-pressed:bg-role-soft aria-pressed:text-role"
            >
              {createElement(Icon, { className: "size-4.5" })}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">Color</legend>
        <div className="flex flex-wrap gap-2">
          {[...new Set([...COLORS, color])].map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={color === value}
              aria-label={value}
              onClick={() => setColor(value)}
              className={clsx("size-9 rounded-full border-[3px] border-white", color === value && "ring-2 ring-ink")}
              style={{ background: value }}
            />
          ))}
        </div>
      </fieldset>
      <div className="flex justify-end gap-2 pt-1">
        <Button look="plain" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" busy={isPending}>
          {category ? "Save" : "Add"}
        </Button>
      </div>
    </form>
  )
}

export const Categories = () => {
  const { data, error, refetch } = useGet<Category[]>("/categories")
  const [editing, setEditing] = useState<Category | "new" | null>(null)
  const [removing, setRemoving] = useState<Category | null>(null)
  const remove = useSend({ done: "Category removed", onDone: () => setRemoving(null), refresh: ["/categories"] })
  return (
    <>
      <PageHeader title="Categories">
        <Button onClick={() => setEditing("new")}>
          <Plus className="size-4" />
          Add category
        </Button>
      </PageHeader>
      <div className="card overflow-hidden">
        {error ? (
          <Failed error={error} retry={refetch} />
        ) : !data ? (
          <Rows />
        ) : data.length ? (
          <ul className="divide-y divide-line">
            {data.map((category) => (
              <li key={category.id} className="flex items-center gap-4 px-4 py-3">
                <CategoryMark category={category} />
                <div className="min-w-0 grow">
                  <p className="font-medium">{category.name}</p>
                  <p className="truncate text-sm text-muted">{category.description}</p>
                </div>
                <span className="hidden text-sm text-muted sm:block">{count(category.reportCount, "report")}</span>
                <Button look="quiet" size="icon" aria-label={`Edit ${category.name}`} onClick={() => setEditing(category)}>
                  <Pencil className="size-4" />
                </Button>
                <Button
                  look="quiet"
                  size="icon"
                  aria-label={`Remove ${category.name}`}
                  title={category.reportCount ? "Reports use this category" : undefined}
                  disabled={category.reportCount > 0}
                  onClick={() => setRemoving(category)}
                >
                  <Trash2 className="size-4" />
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <Empty icon={Tags} title="No categories yet">
            Residents choose one when they report a problem.
          </Empty>
        )}
      </div>
      <Dialog open={Boolean(editing)} onClose={() => setEditing(null)} title={editing === "new" ? "Add category" : "Edit category"}>
        {editing && <CategoryForm category={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
      </Dialog>
      <Confirm
        open={Boolean(removing)}
        onClose={() => setRemoving(null)}
        onConfirm={() => remove.send({ path: `/categories/${removing!.id}`, method: "DELETE" })}
        busy={remove.isPending}
        title={`Remove ${removing?.name}?`}
        description="Residents can no longer choose it."
        action="Remove"
      />
    </>
  )
}

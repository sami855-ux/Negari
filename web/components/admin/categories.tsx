"use client"

import { Pencil, Plus, Tags, Trash2 } from "lucide-react"
import Link from "next/link"
import { type FormEvent, createElement, useState } from "react"
import { CategoryMark } from "@/components/report/category-mark"
import { CATEGORY_ICONS } from "@/components/report/icons"
import { Empty, Failed, PageHeader, Rows } from "@/components/ui/bits"
import { Button } from "@/components/ui/button"
import { Confirm, Dialog, DialogActions } from "@/components/ui/dialog"
import { Input, Select } from "@/components/ui/field"
import { count } from "@/lib/format"
import { useGet, useSend } from "@/lib/hooks"
import type { Category, Team } from "@/lib/types"

const CategoryForm = ({ category, onClose }: { category: Category | null; onClose: () => void }) => {
  const [icon, setIcon] = useState(category?.icon ?? "alert")
  const teams = useGet<Team[]>("/teams")
  const { send, isPending, fields } = useSend({ done: category ? "Category saved" : "Category added", onDone: onClose, refresh: ["/categories", "/teams"] })
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const { name, description, teamId } = Object.fromEntries(new FormData(event.currentTarget))
    const body = { name, description: description || null, icon, teamId: teamId || null }
    send(category ? { path: `/categories/${category.id}`, method: "PATCH", body } : { path: "/categories", body })
  }
  return (
    <form onSubmit={submit} className="space-y-5">
      <Input label="Name" name="name" defaultValue={category?.name} maxLength={60} required error={fields.name} />
      <Input label="What belongs here" name="description" defaultValue={category?.description ?? ""} maxLength={300} error={fields.description} />
      {Boolean(teams.data?.length) && (
        <Select label="Who takes care of it" name="teamId" defaultValue={category?.team?.id ?? ""}>
          <option value="">The officer of the area</option>
          {teams.data!.map(({ id, name, kind }) => (
            <option key={id} value={id}>
              {name}
              {kind === "PARTNER" && " (partner)"}
            </option>
          ))}
        </Select>
      )}
      <fieldset>
        <legend className="mb-2 text-[15px] font-medium">Icon</legend>
        <div className="flex flex-wrap gap-2">
          {Object.entries(CATEGORY_ICONS).map(([name, Icon]) => (
            <button
              key={name}
              type="button"
              aria-pressed={icon === name}
              aria-label={name}
              onClick={() => setIcon(name)}
              className="grid size-12 place-items-center rounded-full bg-field transition-colors hover:bg-press aria-pressed:bg-role aria-pressed:text-white"
            >
              {createElement(Icon, { className: "size-5" })}
            </button>
          ))}
        </div>
      </fieldset>
      <DialogActions onClose={onClose}>
        <Button type="submit" busy={isPending}>
          {category ? "Save" : "Add"}
        </Button>
      </DialogActions>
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
          <Plus className="size-4.5" />
          Add category
        </Button>
      </PageHeader>
      {error ? (
        <Failed error={error} retry={refetch} />
      ) : !data ? (
        <Rows />
      ) : data.length ? (
        <ul className="stagger grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {data.map((category) => (
            <li key={category.id} className="panel flex flex-col p-6">
              <div className="flex items-start justify-between gap-3">
                <CategoryMark category={category} className="!size-14" />
                <div className="-mr-2 flex">
                  <Button look="quiet" size="icon" aria-label={`Edit ${category.name}`} onClick={() => setEditing(category)}>
                    <Pencil className="size-4.5" />
                  </Button>
                  <Button
                    look="quiet"
                    size="icon"
                    aria-label={`Remove ${category.name}`}
                    title={category.reportCount ? "Reports use this category" : undefined}
                    disabled={category.reportCount > 0}
                    onClick={() => setRemoving(category)}
                  >
                    <Trash2 className="size-4.5" />
                  </Button>
                </div>
              </div>
              <h2 className="mt-5 text-lg font-semibold">{category.name}</h2>
              <p className="mt-0.5 leading-relaxed text-muted">{category.description}</p>
              <p className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-4 text-[15px]">
                {category.reportCount ? (
                  <Link href={`/reports?categoryId=${category.id}`} className="font-semibold text-role hover:underline">
                    {count(category.reportCount, "report")}
                  </Link>
                ) : (
                  <span className="text-muted">No reports</span>
                )}
                {category.team && <span className="rounded-full bg-white px-3.5 py-1 font-medium">{category.team.name}</span>}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <Empty icon={Tags} title="No categories yet">
          Residents choose one when they report a problem.
        </Empty>
      )}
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

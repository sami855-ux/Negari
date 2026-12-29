"use client"

import { Hexagon, Pencil, Plus, Trash2 } from "lucide-react"
import { type FormEvent, useState } from "react"
import { RegionEditor, ReportMap } from "@/components/map"
import type { Corner } from "@/components/map/region-editor"
import { Avatar, Empty, Failed, PageHeader, Skeleton } from "@/components/ui/bits"
import { Button } from "@/components/ui/button"
import { Confirm, Dialog } from "@/components/ui/dialog"
import { Input } from "@/components/ui/field"
import { count } from "@/lib/format"
import { useGet, useList, useSend } from "@/lib/hooks"
import type { Region, User } from "@/lib/types"

const toCorners = (region: Region | null): Corner[] => region?.polygon.coordinates[0].slice(0, -1).map(([lng, lat]) => [lat, lng]) ?? []

const RegionForm = ({ region, others, onClose }: { region: Region | null; others: Region[]; onClose: () => void }) => {
  const [corners, setCorners] = useState(() => toCorners(region))
  const [officerIds, setOfficerIds] = useState<string[]>(region?.officers.map(({ id }) => id) ?? [])
  const officers = useList<User>("/users?role=OFFICER&status=active&pageSize=100")
  const { send, isPending, fields } = useSend({ done: region ? "Region saved" : "Region added", onDone: onClose, refresh: ["/regions", "/users", "/stats"] })
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const ring = [...corners, corners[0]].map(([lat, lng]) => [lng, lat])
    const body = { name: new FormData(event.currentTarget).get("name"), polygon: { type: "Polygon", coordinates: [ring] }, officerIds }
    send(region ? { path: `/regions/${region.id}`, method: "PATCH", body } : { path: "/regions", body })
  }
  const toggle = (id: string) => setOfficerIds((ids) => (ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id]))
  return (
    <form onSubmit={submit} className="space-y-5">
      <Input label="Name" name="name" defaultValue={region?.name} maxLength={80} required error={fields.name} />
      <div>
        <div className="mb-1.5 flex items-center justify-between gap-4 text-sm">
          <span className="font-medium">Area</span>
          {corners.length > 0 && (
            <button type="button" onClick={() => setCorners([])} className="font-medium text-role hover:underline">
              Start over
            </button>
          )}
        </div>
        <div className="h-80">
          <RegionEditor corners={corners} onChange={setCorners} others={others} />
        </div>
        <p className="mt-1.5 text-[13px] text-muted">
          {corners.length < 3 ? "Click the map to mark the corners, one after another." : "Drag a corner to move it. Click it to remove it."}
        </p>
      </div>
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">Officers</legend>
        <div className="flex flex-wrap gap-2">
          {officers.data?.data.map((officer) => (
            <label
              key={officer.id}
              className="flex cursor-pointer items-center gap-2 rounded-lg border border-line py-1.5 pl-2 pr-3 text-[15px] hover:bg-wash has-checked:border-role has-checked:bg-role-soft has-focus-visible:outline-2 has-focus-visible:outline-role"
            >
              <input type="checkbox" className="sr-only" checked={officerIds.includes(officer.id)} onChange={() => toggle(officer.id)} />
              <Avatar person={officer} size="sm" />
              {officer.username}
            </label>
          ))}
          {officers.data?.data.length === 0 && <p className="text-[15px] text-muted">No officers yet. Invite one under People.</p>}
        </div>
        <p className="mt-1.5 text-[13px] text-muted">New reports from this area go to whoever has the least to do.</p>
      </fieldset>
      <div className="flex justify-end gap-2">
        <Button look="plain" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" busy={isPending} disabled={corners.length < 3}>
          {region ? "Save" : "Add region"}
        </Button>
      </div>
    </form>
  )
}

export const Regions = () => {
  const { data, error, refetch } = useGet<Region[]>("/regions")
  const [editing, setEditing] = useState<Region | "new" | null>(null)
  const [removing, setRemoving] = useState<Region | null>(null)
  const remove = useSend({ done: "Region removed", onDone: () => setRemoving(null), refresh: ["/regions", "/users", "/reports"] })
  return (
    <>
      <PageHeader title="Regions">
        <Button onClick={() => setEditing("new")}>
          <Plus className="size-4" />
          Add region
        </Button>
      </PageHeader>
      {error ? (
        <Failed error={error} retry={refetch} />
      ) : !data ? (
        <Skeleton className="h-96" />
      ) : data.length ? (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
          <div className="card order-2 h-120 overflow-hidden lg:order-1">
            <ReportMap points={[]} regions={data} className="!rounded-none" />
          </div>
          <ul className="card order-1 divide-y divide-line lg:order-2">
            {data.map((region) => (
              <li key={region.id} className="flex items-start gap-3 p-4">
                <div className="min-w-0 grow">
                  <p className="font-medium">{region.name}</p>
                  <p className="mt-0.5 text-sm text-muted">
                    {count(region.openReports, "open report")}, {count(region.workers.length, "worker")}
                  </p>
                  <p className={`mt-2 flex items-center gap-2 text-sm ${region.officers.length ? "" : "text-danger"}`}>
                    {region.officers.map((officer) => (
                      <Avatar key={officer.id} person={officer} size="sm" />
                    ))}
                    <span className="truncate">{region.officers.length ? region.officers.map(({ username }) => username).join(", ") : "No officer. Reports go to the nearest region."}</span>
                  </p>
                </div>
                <Button look="quiet" size="icon" aria-label={`Edit ${region.name}`} onClick={() => setEditing(region)}>
                  <Pencil className="size-4" />
                </Button>
                <Button look="quiet" size="icon" aria-label={`Remove ${region.name}`} onClick={() => setRemoving(region)}>
                  <Trash2 className="size-4" />
                </Button>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="card">
          <Empty icon={Hexagon} title="No regions yet">
            Draw the areas you look after. Each report then finds its officer by itself.
          </Empty>
        </div>
      )}
      <Dialog open={Boolean(editing)} onClose={() => setEditing(null)} title={editing === "new" ? "Add region" : "Edit region"} wide>
        {editing && (
          <RegionForm
            region={editing === "new" ? null : editing}
            others={data?.filter((region) => region !== editing) ?? []}
            onClose={() => setEditing(null)}
          />
        )}
      </Dialog>
      <Confirm
        open={Boolean(removing)}
        onClose={() => setRemoving(null)}
        onConfirm={() => remove.send({ path: `/regions/${removing!.id}`, method: "DELETE" })}
        busy={remove.isPending}
        title={`Remove ${removing?.name}?`}
        description="Its reports and officers stay, but no longer belong to an area."
        action="Remove"
      />
    </>
  )
}

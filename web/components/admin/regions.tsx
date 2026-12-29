"use client"

import { Hexagon, Pencil, Plus, Trash2 } from "lucide-react"
import Link from "next/link"
import { type FormEvent, useState } from "react"
import { RegionEditor, ReportMap } from "@/components/map"
import type { Corner } from "@/components/map/region-editor"
import { Avatar, Empty, Failed, PageHeader, Skeleton } from "@/components/ui/bits"
import { Button } from "@/components/ui/button"
import { Confirm, Dialog, DialogActions } from "@/components/ui/dialog"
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
        <div className="mb-2 flex items-center justify-between gap-4 text-[15px]">
          <span className="font-medium">Area</span>
          {corners.length > 0 && (
            <button type="button" onClick={() => setCorners([])} className="font-semibold text-role hover:underline">
              Start over
            </button>
          )}
        </div>
        <div className="h-88">
          <RegionEditor corners={corners} onChange={setCorners} others={others} />
        </div>
        <p className="mt-2 text-sm text-muted">
          {corners.length < 3 ? "Click the map to mark the corners, one after another." : "Drag a corner to move it. Click it to remove it."}
        </p>
      </div>
      <fieldset>
        <legend className="mb-2 text-[15px] font-medium">Officers</legend>
        <div className="flex flex-wrap gap-2">
          {officers.data?.data.map((officer) => (
            <label
              key={officer.id}
              className="flex cursor-pointer items-center gap-2.5 rounded-full bg-field py-1.5 pl-1.5 pr-5 font-medium transition-colors hover:bg-press has-checked:bg-role has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-role"
            >
              <input type="checkbox" className="sr-only" checked={officerIds.includes(officer.id)} onChange={() => toggle(officer.id)} />
              <Avatar person={officer} size="sm" />
              {officer.username}
            </label>
          ))}
          {officers.data?.data.length === 0 && <p className="text-[15px] text-muted">No officers yet. Invite one under People.</p>}
        </div>
        <p className="mt-2 text-sm text-muted">New reports from this area go to whoever has the least to do.</p>
      </fieldset>
      <DialogActions onClose={onClose}>
        <Button type="submit" busy={isPending} disabled={corners.length < 3}>
          {region ? "Save" : "Add region"}
        </Button>
      </DialogActions>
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
          <Plus className="size-4.5" />
          Add region
        </Button>
      </PageHeader>
      {error ? (
        <Failed error={error} retry={refetch} />
      ) : !data ? (
        <Skeleton className="h-96" />
      ) : data.length ? (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[25rem_minmax(0,1fr)]">
          <ul className="stagger space-y-3 max-lg:order-2">
            {data.map((region) => (
              <li key={region.id} className="panel p-6">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-lg font-semibold">{region.name}</h2>
                    <p className="mt-0.5 text-[15px] text-muted">
                      <Link href={`/reports?regionId=${region.id}`} className="hover:underline">
                        {count(region.openReports, "open report")}
                      </Link>
                      , {count(region.workers.length, "worker")}
                    </p>
                  </div>
                  <div className="-mr-2 -mt-1 flex">
                    <Button look="quiet" size="icon" aria-label={`Edit ${region.name}`} onClick={() => setEditing(region)}>
                      <Pencil className="size-4.5" />
                    </Button>
                    <Button look="quiet" size="icon" aria-label={`Remove ${region.name}`} onClick={() => setRemoving(region)}>
                      <Trash2 className="size-4.5" />
                    </Button>
                  </div>
                </div>
                <p className={`mt-4 flex items-center gap-2.5 text-[15px] ${region.officers.length ? "" : "text-danger"}`}>
                  {region.officers.map((officer) => (
                    <Avatar key={officer.id} person={officer} size="sm" />
                  ))}
                  <span>{region.officers.length ? region.officers.map(({ username }) => username).join(", ") : "No officer. Reports go to the nearest region."}</span>
                </p>
              </li>
            ))}
          </ul>
          <div className="h-[45dvh] min-h-72 lg:sticky lg:top-24 lg:h-[calc(100dvh-12rem)]">
            <ReportMap points={[]} regions={data} className="!rounded-4xl" />
          </div>
        </div>
      ) : (
        <Empty icon={Hexagon} title="No regions yet">
          Draw the areas you look after. Each report then finds its officer by itself.
        </Empty>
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

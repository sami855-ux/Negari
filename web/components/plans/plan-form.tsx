"use client"

import { type FormEvent, useState } from "react"
import { toast } from "sonner"
import { PlacePicker } from "@/components/map"
import type { Spot } from "@/components/map/base"
import { Button } from "@/components/ui/button"
import { Dialog, DialogActions } from "@/components/ui/dialog"
import { Input, Select, Textarea } from "@/components/ui/field"
import { fromField, toDay, toField } from "@/lib/clock"
import { count, distance } from "@/lib/format"
import { useGet, useSend } from "@/lib/hooks"
import type { Category, Plan } from "@/lib/types"

type Start = Partial<Pick<Plan, "id" | "title" | "description" | "category" | "startsAt" | "endsAt" | "latitude" | "longitude" | "radius" | "place">>

const inTwoDays = (time: string) => `${toDay(new Date(Date.now() + 2 * 86_400_000))}T${time}`

const Form = ({ plan, onClose }: { plan: Start; onClose: () => void }) => {
  const [spot, setSpot] = useState<Spot | null>(plan.latitude === undefined ? null : { latitude: plan.latitude, longitude: plan.longitude! })
  const [radius, setRadius] = useState(plan.radius ?? 300)
  const [startsAt, setStartsAt] = useState(() => (plan.startsAt ? toField(plan.startsAt) : inTwoDays("08:00")))
  const [endsAt, setEndsAt] = useState(() => (plan.endsAt ? toField(plan.endsAt) : inTwoDays("17:00")))
  const categories = useGet<Category[]>("/categories")
  const { send, isPending, fields } = useSend<Plan & { told?: number }>({
    refresh: ["/plans", "/public/plans", "/stats/trouble-spots"],
    onDone: ({ told }) => {
      toast.success(plan.id ? "Planned work saved" : "Work planned", told ? { description: `${count(told, "resident")} near there ${told === 1 ? "has" : "have"} been told.` } : undefined)
      onClose()
    },
  })
  const move = (value: string) => {
    // Moving the start keeps the length of the work.
    const length = fromField(endsAt).getTime() - fromField(startsAt).getTime()
    if (value && length > 0) setEndsAt(toField(new Date(fromField(value).getTime() + length)))
    setStartsAt(value)
  }
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!spot) return
    const { title, description, categoryId, place } = Object.fromEntries(new FormData(event.currentTarget))
    const body = {
      title,
      description: description || null,
      categoryId: categoryId || null,
      place: place || null,
      radius,
      startsAt: fromField(startsAt),
      endsAt: fromField(endsAt),
      latitude: spot.latitude,
      longitude: spot.longitude,
    }
    send(plan.id ? { path: `/plans/${plan.id}`, method: "PATCH", body } : { path: "/plans", body })
  }
  return (
    <form onSubmit={submit} className="space-y-5">
      <Input label="What is planned?" name="title" defaultValue={plan.title} placeholder="Water is off for a new pipe" minLength={4} maxLength={120} required error={fields.title} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input label="Starts" type="datetime-local" value={startsAt} onChange={(event) => move(event.target.value)} required error={fields.startsAt} />
        <Input label="Ends" type="datetime-local" value={endsAt} min={startsAt} onChange={(event) => setEndsAt(event.target.value)} required error={fields.endsAt} />
      </div>
      <div>
        <p className="mb-2 text-[15px] font-medium">Where</p>
        <div className="h-72">
          <PlacePicker value={spot} onChange={setSpot} radius={radius} />
        </div>
        <label className="mt-4 flex items-center gap-4 text-[15px]">
          <span className="w-40 shrink-0">Reaches {distance(radius)}</span>
          <input type="range" min={50} max={3000} step={50} value={radius} onChange={(event) => setRadius(Number(event.target.value))} className="h-2 grow accent-[var(--role)]" aria-label="How far it reaches" />
        </label>
        {!spot && <p className="mt-2 text-sm text-muted">Click the map to mark the place.</p>}
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input label="Street or landmark" name="place" defaultValue={plan.place ?? ""} maxLength={160} error={fields.place} />
        <Select key={categories.data?.length} label="Category" name="categoryId" defaultValue={plan.category?.id ?? ""}>
          <option value="">Not chosen</option>
          {categories.data?.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </Select>
      </div>
      <Textarea label="What should people know? (optional)" name="description" defaultValue={plan.description ?? ""} rows={2} maxLength={1000} error={fields.description} />
      <DialogActions onClose={onClose}>
        <Button type="submit" busy={isPending} disabled={!spot}>
          {plan.id ? "Save" : "Plan it and tell residents"}
        </Button>
      </DialogActions>
    </form>
  )
}

export const PlanDialog = ({ plan, onClose }: { plan: Start | null; onClose: () => void }) => (
  <Dialog open={Boolean(plan)} onClose={onClose} title={plan?.id ? "Change planned work" : "Plan work"} description={plan?.id ? "A new time is sent to everyone who was told." : undefined} wide>
    {plan && <Form plan={plan} onClose={onClose} />}
  </Dialog>
)

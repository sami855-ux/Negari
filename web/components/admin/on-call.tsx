"use client"

import clsx from "clsx"
import { MessageSquareOff, Pencil, PhoneCall, Plus, Trash2 } from "lucide-react"
import { type FormEvent, useState } from "react"
import { useMe } from "@/components/shell/live"
import { Avatar, Empty, Failed, PageHeader, Rows } from "@/components/ui/bits"
import { Button } from "@/components/ui/button"
import { Confirm, Dialog, DialogActions } from "@/components/ui/dialog"
import { Input, Select } from "@/components/ui/field"
import { timeOf } from "@/lib/format"
import { useGet, useList, useSend } from "@/lib/hooks"
import type { Region, Shift, User } from "@/lib/types"

const WEEK: [number, string][] = [
  [1, "Monday"],
  [2, "Tuesday"],
  [3, "Wednesday"],
  [4, "Thursday"],
  [5, "Friday"],
  [6, "Saturday"],
  [0, "Sunday"],
]
const minutesOf = (time: string) => {
  const [hours, minutes] = time.split(":").map(Number)
  return hours * 60 + minutes
}

const ShiftForm = ({ shift, onClose }: { shift: Shift | null; onClose: () => void }) => {
  const [days, setDays] = useState(shift?.days ?? [1, 2, 3, 4, 5])
  const officers = useList<User>("/users?role=OFFICER&status=active&pageSize=100")
  const admins = useList<User>("/users?role=ADMIN&status=active&pageSize=100")
  const regions = useGet<Region[]>("/regions")
  const { send, isPending, fields } = useSend({ done: shift ? "Time saved" : "Time added", onDone: onClose, refresh: ["/shifts"] })
  const people = officers.data && admins.data ? [...officers.data.data, ...admins.data.data] : undefined
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const { userId, regionId, from, to } = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>
    const body = { userId, regionId: regionId || null, days, startsAt: minutesOf(from), endsAt: minutesOf(to) }
    send(shift ? { path: `/shifts/${shift.id}`, method: "PUT", body } : { path: "/shifts", body })
  }
  const toggle = (day: number) => setDays((now) => (now.includes(day) ? now.filter((other) => other !== day) : [...now, day]))
  return (
    <form key={`${people?.length}${regions.data?.length}`} onSubmit={submit} className="space-y-5">
      <Select label="Who" name="userId" defaultValue={shift?.user.id ?? ""} required error={fields.userId}>
        <option value="">Choose a person</option>
        {people?.map(({ id, username, phone }) => (
          <option key={id} value={id}>
            {username}
            {!phone && " (no phone number)"}
          </option>
        ))}
      </Select>
      <fieldset>
        <legend className="mb-2 text-[15px] font-medium">Days</legend>
        <div className="grid grid-cols-7 gap-1.5">
          {WEEK.map(([day, name]) => (
            <button
              key={day}
              type="button"
              aria-pressed={days.includes(day)}
              aria-label={name}
              onClick={() => toggle(day)}
              className="h-12 rounded-full bg-field text-[15px] font-medium transition-colors hover:bg-press aria-pressed:bg-role aria-pressed:text-white"
            >
              {name.slice(0, 2)}
            </button>
          ))}
        </div>
        {fields.days && <p className="mt-2 text-sm text-danger">{fields.days}</p>}
      </fieldset>
      <div className="grid grid-cols-2 gap-4">
        <Input label="From" name="from" type="time" defaultValue={timeOf(shift?.startsAt ?? 480)} required error={fields.startsAt} />
        <Input label="To" name="to" type="time" defaultValue={timeOf(shift?.endsAt ?? 1080)} required error={fields.endsAt} hint="A night can go past midnight." />
      </div>
      <Select label="Area" name="regionId" defaultValue={shift?.region?.id ?? ""}>
        <option value="">The whole city</option>
        {regions.data?.map(({ id, name }) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </Select>
      <DialogActions onClose={onClose}>
        <Button type="submit" busy={isPending} disabled={!days.length}>
          {shift ? "Save" : "Add"}
        </Button>
      </DialogActions>
    </form>
  )
}

const Days = ({ days }: { days: number[] }) => (
  <span className="flex gap-1" role="img" aria-label={WEEK.filter(([day]) => days.includes(day)).map(([, name]) => name).join(", ")}>
    {WEEK.map(([day, name]) => (
      <span key={day} className={clsx("grid size-7.5 place-items-center rounded-full text-[13px] font-semibold", days.includes(day) ? "bg-role text-white" : "bg-field text-faint")}>
        {name[0]}
      </span>
    ))}
  </span>
)

export const OnCall = () => {
  const me = useMe()
  const { data, error, refetch } = useGet<Shift[]>("/shifts", { refetchInterval: 60_000 })
  const [editing, setEditing] = useState<Shift | "new" | null>(null)
  const [removing, setRemoving] = useState<Shift | null>(null)
  const remove = useSend({ done: "Time removed", onDone: () => setRemoving(null), refresh: ["/shifts"] })
  const canEdit = me.permissions.canManageSettings
  const now = data?.filter(({ isNow }) => isNow) ?? []
  return (
    <>
      <PageHeader title="On call">
        {canEdit && (
          <Button onClick={() => setEditing("new")}>
            <Plus className="size-4.5" />
            Add a time
          </Button>
        )}
      </PageHeader>
      {error ? (
        <Failed error={error} retry={refetch} />
      ) : !data ? (
        <Rows count={4} />
      ) : data.length ? (
        <div className="stagger space-y-10">
          <section className="rounded-4xl bg-role-soft p-6 text-role-deep sm:p-8">
            <h2 className="font-medium">{now.length ? "Emergencies go to" : "Nobody is on call right now"}</h2>
            {now.length ? (
              <ul className="mt-4 flex flex-wrap gap-x-10 gap-y-5">
                {now.map((shift) => (
                  <li key={shift.id} className="flex items-center gap-4">
                    <span className="[&>span>span]:!bg-white">
                      <Avatar person={shift.user} size="lg" />
                    </span>
                    <span>
                      <span className="display block text-2xl !leading-tight">{shift.user.username}</span>
                      <span className="text-[15px]">
                        {shift.region?.name ?? "The whole city"}, until {timeOf(shift.endsAt)}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1.5 text-lg">The officers of the area hear about emergencies instead.</p>
            )}
          </section>
          <ul>
            {data.map((shift) => (
              <li key={shift.id} className="-mx-3 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 rounded-3xl px-3 py-3.5 transition-colors hover:bg-hover lg:grid-cols-[auto_minmax(0,1fr)_16rem_9rem_5.5rem]">
                <Avatar person={shift.user} />
                <div className="min-w-0">
                  <p className="truncate font-semibold">{shift.user.username}</p>
                  <p className="flex items-center gap-2 truncate text-[15px] text-muted">
                    {shift.user.isAway ? "Away right now" : (shift.region?.name ?? "The whole city")}
                    {!shift.user.hasPhone && (
                      <span className="flex items-center gap-1.5 text-warn" title="They get no SMS until a number is in their profile">
                        <MessageSquareOff className="size-4" aria-hidden />
                        No phone number
                      </span>
                    )}
                  </p>
                </div>
                <span className="max-lg:order-1 max-lg:col-start-2">
                  <Days days={shift.days} />
                </span>
                <span className="whitespace-nowrap font-medium tabular-nums max-lg:order-1 max-lg:col-start-2">
                  {timeOf(shift.startsAt)} to {timeOf(shift.endsAt)}
                </span>
                <span className="flex justify-end">
                  {canEdit && (
                    <>
                      <Button look="quiet" size="icon" aria-label={`Edit the time of ${shift.user.username}`} onClick={() => setEditing(shift)}>
                        <Pencil className="size-4.5" />
                      </Button>
                      <Button look="quiet" size="icon" aria-label={`Remove the time of ${shift.user.username}`} onClick={() => setRemoving(shift)}>
                        <Trash2 className="size-4.5" />
                      </Button>
                    </>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <Empty icon={PhoneCall} title="Nobody is on call yet">
          When someone could get hurt, whoever is on call hears about it at once. Until then, the officers of the area do.
        </Empty>
      )}
      <Dialog open={Boolean(editing)} onClose={() => setEditing(null)} title={editing === "new" ? "Who is on call?" : "Change the time"}>
        {editing && <ShiftForm shift={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
      </Dialog>
      <Confirm
        open={Boolean(removing)}
        onClose={() => setRemoving(null)}
        onConfirm={() => remove.send({ path: `/shifts/${removing!.id}`, method: "DELETE" })}
        busy={remove.isPending}
        title="Remove this time?"
        description={`${removing?.user.username} is no longer on call then.`}
        action="Remove"
      />
    </>
  )
}

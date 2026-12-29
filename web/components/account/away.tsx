"use client"

import { Palmtree, UserRoundCheck } from "lucide-react"
import { useRouter } from "next/navigation"
import { type FormEvent, useState } from "react"
import { useMe } from "@/components/shell/live"
import { Avatar } from "@/components/ui/bits"
import { Button } from "@/components/ui/button"
import { Dialog, DialogActions } from "@/components/ui/dialog"
import { Input, Select } from "@/components/ui/field"
import { fromField, toDay } from "@/lib/clock"
import { dayOf } from "@/lib/format"
import { useGet, useSend } from "@/lib/hooks"
import type { Person } from "@/lib/types"

type Colleague = Person & { away: { until: string | null } | null }

const today = () => toDay(new Date())

const AwayForm = ({ onClose }: { onClose: () => void }) => {
  const me = useMe()
  const router = useRouter()
  const canName = me.role !== "WORKER"
  const colleagues = useGet<Colleague[]>(canName ? "/users/officers" : null)
  const { send, isPending, fields } = useSend({
    done: "Saved. Have a good time.",
    onDone: () => {
      router.refresh()
      onClose()
    },
  })
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const { from, until, deputyId } = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>
    send({
      path: "/me/away",
      method: "PUT",
      body: {
        from: from > today() ? fromField(`${from}T00:00`) : undefined,
        until: until ? fromField(`${until}T23:59`) : null,
        deputyId: deputyId || null,
      },
    })
  }
  return (
    <form onSubmit={submit} className="space-y-5">
      <div className="grid grid-cols-2 gap-4">
        <Input label="First day" name="from" type="date" min={today()} defaultValue={me.away ? toDay(me.away.from) : today()} required error={fields.from} />
        <Input label="Last day (optional)" name="until" type="date" min={today()} defaultValue={me.away?.until ? toDay(me.away.until) : ""} error={fields.until} />
      </div>
      {canName && (
        <Select key={colleagues.data?.length} label="Who stands in for you?" name="deputyId" defaultValue={me.away?.deputy?.id ?? ""} hint="They see your reports and get your notifications." error={fields.deputyId}>
          <option value="">Nobody</option>
          {colleagues.data
            ?.filter(({ id }) => id !== me.id)
            .map(({ id, username, away }) => (
              <option key={id} value={id}>
                {username}
                {away && " (away too)"}
              </option>
            ))}
        </Select>
      )}
      <DialogActions onClose={onClose}>
        <Button type="submit" busy={isPending}>
          Save
        </Button>
      </DialogActions>
    </form>
  )
}

export const Away = () => {
  const me = useMe()
  const router = useRouter()
  const [isEditing, setIsEditing] = useState(false)
  const back = useSend({ done: "Welcome back", onDone: () => router.refresh() })
  const { away } = me
  const until = away?.until ? ` until ${dayOf(away.until)}` : ""
  return (
    <>
      <div className={`flex flex-wrap items-center gap-5 rounded-[1.75rem] p-6 ${away?.isNow ? "bg-warn-soft" : "bg-fill"}`}>
        <span className="grid size-12 shrink-0 place-items-center rounded-full bg-white">
          {away?.deputy ? <Avatar person={{ ...away.deputy, role: "OFFICER" }} size="lg" /> : <Palmtree className="size-5.5 text-role" aria-hidden />}
        </span>
        <p className="min-w-0 grow basis-52">
          <span className="block font-semibold">{away ? (away.isNow ? `You are away${until}` : `Away from ${dayOf(away.from)}${until}`) : "You are here"}</span>
          <span className="block text-[15px] text-muted">
            {away ? (away.deputy ? `${away.deputy.username} stands in for you` : "New work goes to others") : "New work comes to you"}
          </span>
        </p>
        <span className="flex gap-2 max-sm:w-full max-sm:*:grow">
          <Button look="white" onClick={() => setIsEditing(true)}>
            {away ? "Change" : "Plan time off"}
          </Button>
          {away && (
            <Button busy={back.isPending} onClick={() => back.send({ path: "/me/away", method: "DELETE" })}>
              {away.isNow ? "I'm back" : "Cancel"}
            </Button>
          )}
        </span>
      </div>
      {me.standsInFor.map((colleague) => (
        <p key={colleague.id} className="mt-3 flex items-center gap-3 px-2 text-[15px]">
          <UserRoundCheck className="size-5 shrink-0 text-role" aria-hidden />
          You stand in for {colleague.username}
          {colleague.until && ` until ${dayOf(colleague.until)}`}.
        </p>
      ))}
      <Dialog open={isEditing} onClose={() => setIsEditing(false)} title="Time off">
        {isEditing && <AwayForm onClose={() => setIsEditing(false)} />}
      </Dialog>
    </>
  )
}

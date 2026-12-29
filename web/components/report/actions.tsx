"use client"

import clsx from "clsx"
import { Star } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { Done } from "@/components/done"
import { Avatar, Chips } from "@/components/ui/bits"
import { Button } from "@/components/ui/button"
import { Confirm, Dialog, DialogActions } from "@/components/ui/dialog"
import { Input, Select, Switch, Textarea } from "@/components/ui/field"
import { toForm } from "@/lib/api"
import { SEVERITIES, count } from "@/lib/format"
import { useGet, useSend } from "@/lib/hooks"
import type { Action, Category, Person, Report, Severity } from "@/lib/types"
import { PhotoPicker } from "./photos"

type Copy = { button: string; title: string; hint?: string; done: string; look?: "primary" | "plain" | "danger"; note?: string }

export const ACTIONS: Partial<Record<Action, Copy>> = {
  verify: { button: "Verify", title: "Verify this report", hint: "The resident hears that it is confirmed.", done: "Report verified" },
  assign: { button: "Give to a worker", title: "Give this to a worker", done: "Worker chosen" },
  start: { button: "Start work", title: "Start work", done: "Work started" },
  resolve: { button: "Mark as fixed", title: "Show the finished work", hint: "The resident sees this and confirms it.", done: "Marked as fixed", note: "What was done?" },
  progress: { button: "Post an update", title: "Post an update", hint: "The resident and the officer see it.", done: "Update posted", look: "plain", note: "What is happening?" },
  confirm: { button: "Yes, it's fixed", title: "How did it go?", done: "Thank you for the feedback" },
  "provide-info": { button: "Add the details", title: "Add details", done: "Details sent", note: "Your answer" },
  "request-info": { button: "Ask for details", title: "Ask the resident for details", done: "Question sent", look: "plain", note: "What do you need to know?" },
  reopen: { button: "It's not fixed", title: "Reopen this report", hint: "It goes back to the officer and worker.", done: "Report reopened", look: "plain", note: "What is still wrong?" },
  reject: { button: "Decline", title: "Decline this report", hint: "The resident sees your reason.", done: "Report declined", look: "plain", note: "Reason" },
}

const ORDER: Action[] = ["verify", "assign", "start", "resolve", "confirm", "provide-info", "progress", "request-info", "reopen", "reject"]

type WorkerOption = Person & { region: string | null; isNearby: boolean; isOnline: boolean; openTasks: number }

const Choice = ({ person, note, checked, onChange, name }: { person: Person; note: string; checked: boolean; onChange: () => void; name: string }) => (
  <label className="flex cursor-pointer items-center gap-3.5 rounded-3xl p-3 transition-colors hover:bg-fill has-checked:bg-role-soft has-focus-visible:outline-2 has-focus-visible:outline-role">
    <input type="radio" name={name} checked={checked} onChange={onChange} className="sr-only" />
    <Avatar person={person} />
    <span className="min-w-0 grow">
      <span className="block truncate font-semibold leading-tight">{person.username}</span>
      <span className="block text-[15px] text-muted">{note}</span>
    </span>
    {checked && <Done className="size-7 text-role" />}
  </label>
)

const ActionForm = ({ action, report, onClose }: { action: Action; report: Report; onClose: () => void }) => {
  const copy = ACTIONS[action]!
  const { send, isPending, fields } = useSend({ done: copy.done, onDone: onClose, refresh: ["/reports", "/stats", "/feedback"] })
  const [note, setNote] = useState("")
  const [files, setFiles] = useState<File[]>([])
  const [workerId, setWorkerId] = useState("")
  const [rating, setRating] = useState(0)
  const [severity, setSeverity] = useState(report.severity)
  const [categoryId, setCategoryId] = useState(report.category?.id ?? "")
  const workers = useGet<WorkerOption[]>(action === "assign" ? "/users/workers" : null)
  const categories = useGet<Category[]>(action === "verify" ? "/categories" : null)

  const hasPhotos = ["resolve", "progress", "provide-info"].includes(action)
  const body = {
    verify: { severity, categoryId: categoryId || undefined },
    assign: { workerId, note: note || undefined },
    confirm: { rating, comment: note || undefined },
  }[action as "verify" | "assign" | "confirm"]
  const isReady = action === "assign" ? workerId : action === "confirm" ? rating : true

  return (
    <form
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault()
        send({ path: `/reports/${report.id}/${action}`, body: hasPhotos ? toForm({ note }, { images: files }) : (body ?? { note }) })
      }}
    >
      {action === "verify" && (
        <>
          <Select label="Category" value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
            <option value="">Not chosen</option>
            {categories.data?.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </Select>
          <div>
            <p className="mb-2 text-[15px] font-medium">Severity</p>
            <Chips
              label="Severity"
              value={severity}
              onChange={setSeverity}
              options={(Object.keys(SEVERITIES) as Severity[]).map((value) => ({ value, label: SEVERITIES[value] }))}
              className="!mx-0 !flex-wrap !px-0"
            />
            <p className="mt-2 text-sm text-muted">This sets when the report is due.</p>
          </div>
        </>
      )}
      {action === "assign" && (
        <fieldset className="-mx-3 max-h-80 space-y-1 overflow-y-auto p-0.5">
          <legend className="sr-only">Worker</legend>
          {workers.data?.map((worker) => (
            <Choice
              key={worker.id}
              name="worker"
              person={worker}
              note={[worker.region, worker.openTasks ? count(worker.openTasks, "open task") : "Free now"].filter(Boolean).join(", ")}
              checked={workerId === worker.id}
              onChange={() => setWorkerId(worker.id)}
            />
          ))}
          {workers.data?.length === 0 && <p className="px-3 text-muted">There are no workers yet. An administrator can invite them under People.</p>}
        </fieldset>
      )}
      {action === "confirm" && (
        <fieldset>
          <legend className="mb-2 text-[15px] font-medium">Your rating</legend>
          <div className="-ml-1 flex gap-1">
            {[1, 2, 3, 4, 5].map((star) => (
              <label key={star} className="cursor-pointer rounded-full p-1 has-focus-visible:outline-2 has-focus-visible:outline-role">
                <input type="radio" name="rating" className="sr-only" checked={rating === star} onChange={() => setRating(star)} aria-label={count(star, "star")} />
                <Star className={clsx("size-11 transition-[scale,color,fill] duration-150 hover:scale-110 active:scale-90", star <= rating ? "fill-star text-star" : "text-[#c3cacf]")} />
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {action !== "verify" && (
        <Textarea
          label={copy.note ?? (action === "confirm" ? "Anything to add? (optional)" : "Note for the worker (optional)")}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          required={Boolean(copy.note)}
          minLength={copy.note ? 3 : undefined}
          rows={3}
          error={fields.note}
        />
      )}
      {hasPhotos && (
        <PhotoPicker
          label={action === "resolve" ? "Photos of the result" : "Photos (optional)"}
          files={files}
          onChange={setFiles}
          hint={action === "resolve" ? "Workers add at least one." : undefined}
        />
      )}
      <DialogActions onClose={onClose}>
        <Button type="submit" busy={isPending} disabled={!isReady} look={action === "reject" ? "danger" : "primary"}>
          {copy.button}
        </Button>
      </DialogActions>
    </form>
  )
}

export const ActionButtons = ({ report }: { report: Report }) => {
  const [open, setOpen] = useState<Action | null>(null)
  const start = useSend({ done: "Work started", refresh: ["/reports"] })
  const actions = ORDER.filter((action) => report.actions?.includes(action))
  if (!actions.length) return null
  const copy = open && ACTIONS[open]
  const main = actions[0] === "reopen" || (actions[0] === "assign" && report.worker) ? -1 : 0
  const label = (action: Action) => {
    if (action === "assign" && report.worker) return "Change the worker"
    if (action === "reopen" && !report.isMine) return "Reopen"
    return ACTIONS[action]!.button
  }
  return (
    <>
      <div className="flex flex-wrap gap-2">
        {actions.map((action, index) => (
          <Button
            key={action}
            size={index === main ? "lg" : "md"}
            look={index === main ? "primary" : "white"}
            className={index === main ? "w-full" : "grow"}
            busy={action === "start" && start.isPending}
            onClick={() => (action === "start" ? start.send({ path: `/reports/${report.id}/start` }) : setOpen(action))}
          >
            {label(action)}
          </Button>
        ))}
      </div>
      <Dialog open={Boolean(open)} onClose={() => setOpen(null)} title={copy?.title ?? ""} description={copy?.hint}>
        {open && <ActionForm key={open} action={open} report={report} onClose={() => setOpen(null)} />}
      </Dialog>
    </>
  )
}

export const EditDialog = ({ report, open, onClose }: { report: Report; open: boolean; onClose: () => void }) => {
  const { send, isPending, fields } = useSend({ done: "Report saved", onDone: onClose, refresh: ["/reports", "/stats"] })
  const categories = useGet<Category[]>(open ? "/categories" : null)
  const [isPublic, setIsPublic] = useState(report.isPublic !== false)
  return (
    <Dialog open={open} onClose={onClose} title="Edit report">
      <form
        className="space-y-5"
        onSubmit={(event) => {
          event.preventDefault()
          const values = Object.fromEntries(new FormData(event.currentTarget))
          send({ path: `/reports/${report.id}`, method: "PATCH", body: { ...values, categoryId: values.categoryId || null, isPublic } })
        }}
      >
        <Input label="Title" name="title" defaultValue={report.title} error={fields.title} required />
        <Textarea label="Description" name="description" defaultValue={report.description} error={fields.description} required />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Select key={categories.data?.length} label="Category" name="categoryId" defaultValue={report.category?.id ?? ""}>
            <option value="">Not chosen</option>
            {categories.data?.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </Select>
          <Select label="Severity" name="severity" defaultValue={report.severity}>
            {Object.entries(SEVERITIES).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </div>
        <Switch label="Show on the public map" hint="Only after it is verified" checked={isPublic} onChange={setIsPublic} />
        <DialogActions onClose={onClose}>
          <Button type="submit" busy={isPending}>
            Save
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}

export const ReassignDialog = ({ report, open, onClose }: { report: Report; open: boolean; onClose: () => void }) => {
  const { send, isPending } = useSend({ done: "Officer changed", onDone: onClose, refresh: ["/reports"] })
  const officers = useGet<(Person & { region: { name: string } | null; isActive: boolean; open: number })[]>(open ? "/stats/officers" : null)
  const [officerId, setOfficerId] = useState(report.officer?.id ?? "")
  return (
    <Dialog open={open} onClose={onClose} title="Change the officer">
      <form
        className="space-y-5"
        onSubmit={(event) => {
          event.preventDefault()
          send({ path: `/reports/${report.id}/reassign`, body: { officerId } })
        }}
      >
        <fieldset className="-mx-3 max-h-80 space-y-1 overflow-y-auto p-0.5">
          <legend className="sr-only">Officer</legend>
          {officers.data
            ?.filter(({ isActive }) => isActive)
            .map((officer) => (
              <Choice
                key={officer.id}
                name="officer"
                person={officer}
                note={[officer.region?.name, count(officer.open, "open report")].filter(Boolean).join(", ")}
                checked={officerId === officer.id}
                onChange={() => setOfficerId(officer.id)}
              />
            ))}
        </fieldset>
        <DialogActions onClose={onClose}>
          <Button type="submit" busy={isPending} disabled={!officerId || officerId === report.officer?.id}>
            Save
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}

export const RemoveDialog = ({ report, open, onClose, onGone }: { report: Report; open: boolean; onClose: () => void; onGone?: () => void }) => {
  const router = useRouter()
  const { send, isPending } = useSend({ done: "Report removed", onDone: onGone ?? (() => router.replace("/reports")), refresh: ["/reports?", "/stats"] })
  return (
    <Confirm
      open={open}
      onClose={onClose}
      busy={isPending}
      onConfirm={() => send({ path: `/reports/${report.id}`, method: "DELETE" })}
      title="Remove this report?"
      description="The report, its photos and its comments are deleted for everyone. This can't be undone."
      action="Remove"
    />
  )
}


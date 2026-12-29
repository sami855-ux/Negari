"use client"

import clsx from "clsx"
import { Star } from "lucide-react"
import { useRouter } from "next/navigation"
import { useCallback, useState } from "react"
import { toast } from "sonner"
import { PlacePicker } from "@/components/map"
import type { Spot } from "@/components/map/base"
import { Chips } from "@/components/ui/bits"
import { Button } from "@/components/ui/button"
import { Confirm, Dialog, DialogActions } from "@/components/ui/dialog"
import { Input, Select, Switch, Textarea } from "@/components/ui/field"
import { toForm } from "@/lib/api"
import { fromField, toDay } from "@/lib/clock"
import { HOLD_REASONS, SEVERITIES, count } from "@/lib/format"
import { type Position, useGet, useSend } from "@/lib/hooks"
import type { Action, Category, HoldReason, Report, Severity } from "@/lib/types"
import { GiveDialog } from "./give"
import { PhotoPicker } from "./photos"
import { Here } from "./proof"

type Copy = { button: string; title: string; hint?: string; done: string; look?: "primary" | "plain" | "danger"; note?: string }

export const ACTIONS: Partial<Record<Action, Copy>> = {
  verify: { button: "Verify", title: "Verify this report", hint: "The resident hears that it is confirmed.", done: "Report verified" },
  "answer-alert": { button: "I'm on it", title: "", done: "" },
  resume: { button: "Go on with the work", title: "", done: "" },
  assign: { button: "Give to a worker", title: "", done: "" },
  start: { button: "Start work", title: "Start work", done: "Work started" },
  resolve: { button: "Mark as fixed", title: "Show the finished work", hint: "The resident sees this and confirms it.", done: "Marked as fixed", note: "What was done?" },
  progress: { button: "Post an update", title: "Post an update", hint: "The resident and the officer see it.", done: "Update posted", look: "plain", note: "What is happening?" },
  confirm: { button: "Yes, it's fixed", title: "How did it go?", done: "Thank you for the feedback" },
  "provide-info": { button: "Add the details", title: "Add details", done: "Details sent", note: "Your answer" },
  "request-info": { button: "Ask for details", title: "Ask the resident for details", done: "Question sent", look: "plain", note: "What do you need to know?" },
  reopen: { button: "It's not fixed", title: "Reopen this report", hint: "It goes back to the officer and worker.", done: "Report reopened", look: "plain", note: "What is still wrong?" },
  reject: { button: "Decline", title: "Decline this report", hint: "The resident sees your reason.", done: "Report declined", look: "plain", note: "Reason" },
  hold: { button: "Put on hold", title: "Put this on hold", hint: "The clock stops, and the resident sees why.", done: "On hold" },
  "hand-back": { button: "I can't do this", title: "Hand this back", hint: "The officer reads your reason and finds someone else.", done: "Handed back", note: "What stops you?" },
}

const DIRECT: Partial<Record<Action, string>> = { start: "Work started", resume: "The work goes on", "answer-alert": "You are on it" }

const ORDER: Action[] = ["answer-alert", "resume", "verify", "assign", "start", "resolve", "confirm", "provide-info", "progress", "request-info", "reopen", "reject", "hold", "hand-back"]

const ActionForm = ({ action, report, onClose }: { action: Action; report: Report; onClose: () => void }) => {
  const copy = ACTIONS[action]!
  const { send, isPending, fields } = useSend({ done: copy.done, onDone: onClose, refresh: ["/reports", "/stats", "/feedback"] })
  const [note, setNote] = useState("")
  const [files, setFiles] = useState<File[]>([])
  const [reason, setReason] = useState<HoldReason>("PARTS")
  const [until, setUntil] = useState("")
  const [tomorrow] = useState(() => toDay(new Date(Date.now() + 86_400_000)))
  const [position, setPosition] = useState<Position | null>(null)
  const found = useCallback((next: Position) => setPosition(next), [])
  const [rating, setRating] = useState(0)
  const [severity, setSeverity] = useState(report.severity)
  const [categoryId, setCategoryId] = useState(report.category?.id ?? "")
  const categories = useGet<Category[]>(action === "verify" ? "/categories" : null)

  const hasPhotos = ["resolve", "progress", "provide-info"].includes(action)
  const body = {
    verify: { severity, categoryId: categoryId || undefined },
    hold: { reason, note: note || undefined, until: until ? fromField(`${until}T18:00`) : undefined },
    confirm: { rating, comment: note || undefined },
  }[action as "verify" | "hold" | "confirm"]
  const isReady = action === "confirm" ? rating : true
  const hasPlace = action === "resolve" && report.worker && report.actions?.includes("progress")

  return (
    <form
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault()
        send({ path: `/reports/${report.id}/${action}`, body: hasPhotos ? toForm({ note, ...(action === "resolve" && position) }, { images: files }) : (body ?? { note }) })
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
      {action === "hold" && (
        <>
          <Select label="Reason" value={reason} onChange={(event) => setReason(event.target.value as HoldReason)}>
            {Object.entries(HOLD_REASONS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
          <Input
            label="Likely until (optional)"
            type="date"
            min={tomorrow}
            value={until}
            onChange={(event) => setUntil(event.target.value)}
            hint="You get a reminder on that day."
            error={fields.until}
          />
        </>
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
          label={copy.note ?? (action === "hold" && reason === "OTHER" ? "Why?" : "Anything to add? (optional)")}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          required={Boolean(copy.note) || (action === "hold" && reason === "OTHER")}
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
          hint={hasPlace ? "At least one, taken now." : undefined}
          isExact={action === "resolve"}
        />
      )}
      {hasPlace && <Here report={report} onFound={found} />}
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
  const direct = useSend({ refresh: ["/reports", "/stats"] })
  const actions = ORDER.filter((action) => report.actions?.includes(action))
  if (!actions.length) return null
  const copy = open && ACTIONS[open]
  const isGiven = Boolean(report.worker || report.partner)
  const main = actions[0] === "reopen" || actions[0] === "hand-back" || (actions[0] === "assign" && isGiven) ? -1 : 0
  const label = (action: Action) => {
    if (action === "assign" && isGiven) return report.partner ? "Give to someone else" : "Change the worker"
    if (action === "reopen" && !report.isMine) return "Reopen"
    return ACTIONS[action]!.button
  }
  const press = (action: Action) => {
    if (!DIRECT[action]) return setOpen(action)
    direct.send({ path: `/reports/${report.id}/${action}` }, { onSuccess: () => toast.success(DIRECT[action]) })
  }
  return (
    <>
      <div className="flex flex-wrap gap-2">
        {actions.map((action, index) => (
          <Button
            key={action}
            size={index === main ? "lg" : "md"}
            look={index === main ? (action === "answer-alert" ? "danger" : "primary") : "white"}
            className={index === main ? "w-full" : "grow"}
            busy={direct.isPending && direct.variables?.path.endsWith(action)}
            onClick={() => press(action)}
          >
            {label(action)}
          </Button>
        ))}
      </div>
      <GiveDialog report={report} open={open === "assign"} onClose={() => setOpen(null)} />
      <Dialog open={Boolean(open) && open !== "assign"} onClose={() => setOpen(null)} title={copy?.title ?? ""} description={copy?.hint}>
        {open && open !== "assign" && <ActionForm key={open} action={open} report={report} onClose={() => setOpen(null)} />}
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

/** For reports by SMS that only name an area, and for pins in the wrong spot. */
export const PlaceDialog = ({ report, open, onClose }: { report: Report; open: boolean; onClose: () => void }) => {
  const [spot, setSpot] = useState<Spot>(report.location)
  const [address, setAddress] = useState(report.location.address ?? "")
  const { send, isPending, fields } = useSend({ done: "Place saved", onDone: onClose, refresh: ["/reports", "/stats"] })
  return (
    <Dialog open={open} onClose={onClose} title="Where exactly is it?" wide>
      <form
        className="space-y-5"
        onSubmit={(event) => {
          event.preventDefault()
          send({ path: `/reports/${report.id}`, method: "PATCH", body: { latitude: spot.latitude, longitude: spot.longitude, address: address || null } })
        }}
      >
        <div className="h-88">
          <PlacePicker value={spot} onChange={setSpot} />
        </div>
        <Input label="Street or landmark" value={address} onChange={(event) => setAddress(event.target.value)} maxLength={200} error={fields.address} />
        <DialogActions onClose={onClose}>
          <Button type="submit" busy={isPending}>
            Save the place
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


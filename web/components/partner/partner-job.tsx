"use client"

import { CalendarClock, Clock, Hash, LinkIcon, Navigation, TriangleAlert } from "lucide-react"
import { type FormEvent, type ReactNode, useCallback, useState } from "react"
import { Done } from "@/components/done"
import { ReportMap } from "@/components/map"
import { Gallery, PhotoPicker, PhotoViewer, type Viewing } from "@/components/report/photos"
import { Here } from "@/components/report/proof"
import { Empty, Failed, SeverityTag, Skeleton } from "@/components/ui/bits"
import { Button, buttonStyle } from "@/components/ui/button"
import { Dialog, DialogActions } from "@/components/ui/dialog"
import { Input, Textarea } from "@/components/ui/field"
import { ApiError, toForm } from "@/lib/api"
import { fromField, toDay } from "@/lib/clock"
import { dateTime, dayOf } from "@/lib/format"
import { type Position, useGet, useSend } from "@/lib/hooks"
import type { CategoryMarkOf, EventType, Severity, Status } from "@/lib/types"

type Job = {
  code: string
  title: string
  description: string
  images: string[]
  video: string | null
  severity: Severity
  status: Status
  category: CategoryMarkOf | null
  location: { latitude: number; longitude: number; address: string | null; area: string | null }
  createdAt: string
  dueAt: string | null
  team: string
  officer: string | null
  sentAt: string
  acceptedAt: string | null
  reference: string | null
  promisedAt: string | null
  trail: { id: string; type: EventType; note: string | null; images: string[]; createdAt: string }[]
}
type Step = "accept" | "update" | "complete" | "decline"

const STEPS: Record<Step, { title: string; button: string; done: string }> = {
  accept: { title: "Take this job", button: "Take the job", done: "Thank you. The city knows you are on it." },
  update: { title: "Post an update", button: "Post update", done: "Update posted" },
  complete: { title: "Mark as fixed", button: "Mark as fixed", done: "Marked as fixed" },
  decline: { title: "You can't do this?", button: "Send it back", done: "Sent back to the city" },
}
const STEP_TITLES: Partial<Record<EventType, string>> = {
  SENT_TO_PARTNER: "Sent to you",
  PARTNER_ACCEPTED: "You took the job",
  PROGRESS: "Your update",
  RESOLVED: "You marked it as fixed",
}

const StepForm = ({ step, job, path, onDone, onClose }: { step: Step; job: Job; path: string; onDone: () => void; onClose: () => void }) => {
  const [photos, setPhotos] = useState<File[]>([])
  const [position, setPosition] = useState<Position | null>(null)
  const found = useCallback((next: Position) => setPosition(next), [])
  const { send, isPending, fields } = useSend({ done: STEPS[step].done, refresh: step === "decline" ? [] : ["/partner/"], onDone })
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const { note, reference, promisedAt } = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>
    if (step === "accept") return send({ path: `${path}/accept`, body: { reference: reference || undefined, promisedAt: promisedAt ? fromField(`${promisedAt}T18:00`) : undefined } })
    if (step === "decline") return send({ path: `${path}/decline`, body: { note } })
    send({ path: `${path}/${step}`, body: toForm({ note, ...(step === "complete" && position) }, { images: photos }) })
  }
  return (
    <form onSubmit={submit} className="space-y-5">
      {step === "accept" ? (
        <>
          <Input label="Your own number for it (optional)" name="reference" defaultValue={job.reference ?? ""} maxLength={60} placeholder="WO-2214" error={fields.reference} />
          <Input label="Done by (optional)" name="promisedAt" type="date" min={toDay(new Date())} defaultValue={job.promisedAt ? toDay(job.promisedAt) : ""} hint="The city and the resident see this day." error={fields.promisedAt} />
        </>
      ) : (
        <Textarea
          label={step === "complete" ? "What was done?" : step === "decline" ? "Why not?" : "What is new?"}
          name="note"
          rows={3}
          minLength={3}
          maxLength={1000}
          required
          autoFocus
          error={fields.note}
        />
      )}
      {(step === "update" || step === "complete") && (
        <PhotoPicker label={step === "complete" ? "Photos of the finished work" : "Photos (optional)"} hint={step === "complete" ? "At least one, taken now." : undefined} files={photos} onChange={setPhotos} isExact={step === "complete"} />
      )}
      {step === "complete" && <Here report={job} onFound={found} />}
      <DialogActions onClose={onClose}>
        <Button type="submit" look={step === "decline" ? "danger" : "primary"} busy={isPending} disabled={step === "complete" && !photos.length}>
          {STEPS[step].button}
        </Button>
      </DialogActions>
    </form>
  )
}

const Fact = ({ icon: Icon, children, isBad }: { icon: typeof Clock; children: ReactNode; isBad?: boolean }) => (
  <p className={`flex items-center gap-2.5 text-[15px] ${isBad ? "font-semibold text-danger" : "text-role-deep"}`}>
    <Icon className="size-4.5 shrink-0" aria-hidden />
    {children}
  </p>
)

const End = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className="mx-auto flex max-w-md animate-rise flex-col items-center py-20 text-center">
    <Done className="size-24 text-role" />
    <h1 className="display mt-7 text-4xl">{title}</h1>
    <p className="mt-3 text-lg leading-relaxed text-muted">{children}</p>
  </div>
)

/** Everything a company outside needs for one job. The link is the key, so there is nothing to sign in to. */
export const PartnerJob = ({ token }: { token: string }) => {
  const path = `/partner/${token}`
  const { data: job, error, refetch } = useGet<Job>(path)
  const [step, setStep] = useState<Step | null>(null)
  const [isDeclined, setIsDeclined] = useState(false)
  const [viewing, setViewing] = useState<Viewing>(null)

  if (isDeclined) return <End title="Sent back">The city will find someone else. You can close this page.</End>
  if (error instanceof ApiError && [404, 422].includes(error.status)) {
    return (
      <Empty icon={LinkIcon} title="This link doesn't open a job anymore">
        The job may have gone to someone else. Ask the city for a new link.
      </Empty>
    )
  }
  if (error) return <Failed error={error} retry={refetch} />
  if (!job) return <Skeleton className="h-96" />

  const isFixed = job.status === "RESOLVED"
  const isLate = !isFixed && Boolean(job.dueAt) && new Date(job.dueAt!) < new Date()
  const { latitude, longitude, address, area } = job.location
  return (
    <main className="animate-fade">
      <h1 className="display max-w-3xl text-[clamp(2rem,5vw,3.25rem)]">{job.title}</h1>
      <p className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-muted">
        <span className="font-medium tabular-nums text-ink">{job.code}</span>
        {job.category && <span>{job.category.name}</span>}
        <SeverityTag severity={job.severity} />
      </p>
      <div className="mt-9 grid grid-cols-1 items-start gap-x-12 gap-y-9 lg:grid-cols-[minmax(0,1fr)_23rem]">
        <section className="rounded-[1.75rem] bg-role-soft p-6 lg:sticky lg:top-6 lg:order-2">
          {isFixed && <Done className="mb-4 size-12 text-role" />}
          <p className="text-[22px] font-semibold leading-snug text-role-deep">
            {isFixed ? "Fixed. Thank you." : job.acceptedAt ? "You are on it." : `Can ${job.team} take care of this?`}
          </p>
          <div className="mt-3 space-y-1.5 empty:hidden">
            {job.dueAt && !isFixed && (
              <Fact icon={isLate ? TriangleAlert : Clock} isBad={isLate}>
                {isLate ? "Was due" : "Due"} {dateTime(job.dueAt)}
              </Fact>
            )}
            {job.promisedAt && !isFixed && <Fact icon={CalendarClock}>You said {dayOf(job.promisedAt)}</Fact>}
            {job.reference && <Fact icon={Hash}>{job.reference}</Fact>}
          </div>
          {!isFixed && (
            <div className="mt-6 flex flex-wrap gap-2">
              <Button size="lg" className="w-full" onClick={() => setStep(job.acceptedAt ? "complete" : "accept")}>
                {job.acceptedAt ? "Mark as fixed" : "Take the job"}
              </Button>
              {job.acceptedAt && (
                <Button look="white" className="grow" onClick={() => setStep("update")}>
                  Post an update
                </Button>
              )}
              {job.acceptedAt && (
                <Button look="white" className="grow" onClick={() => setStep("accept")}>
                  Change the day
                </Button>
              )}
              <Button look="white" className="grow" onClick={() => setStep("decline")}>
                We can&apos;t do this
              </Button>
            </div>
          )}
        </section>
        <div className="min-w-0 space-y-9">
          {job.images.length > 0 && <Gallery images={job.images} className="h-72 sm:h-96" onOpen={(index) => setViewing({ images: job.images, index })} />}
          <p className="max-w-[65ch] whitespace-pre-line text-lg leading-relaxed">{job.description}</p>
          {job.video && <video src={job.video} controls playsInline preload="metadata" className="max-h-96 w-full rounded-3xl bg-ink" />}
          <section>
            <div className="h-72">
              <ReportMap points={[{ key: job.code, latitude, longitude, title: job.title, status: job.status }]} className="!rounded-3xl" scroll={false} />
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
              <p>{[address, area].filter(Boolean).join(", ") || "Marked on the map"}</p>
              <a href={`https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`} target="_blank" rel="noreferrer" className={buttonStyle({ look: "plain", size: "sm" })}>
                <Navigation className="size-4" />
                Directions
              </a>
            </div>
          </section>
          <section>
            <h2 className="mb-4 text-[22px] font-semibold">So far</h2>
            <ol className="space-y-6">
              {job.trail.map((event) => (
                <li key={event.id} className="flex gap-4">
                  <span className="mt-2 size-3 shrink-0 rounded-full bg-role" aria-hidden />
                  <div className="min-w-0">
                    <p className="font-semibold">{STEP_TITLES[event.type] ?? "Update"}</p>
                    <p className="text-[15px] text-muted">{dateTime(event.createdAt)}</p>
                    {event.note && <p className="mt-1.5 leading-relaxed">{event.note}</p>}
                    {event.images.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {event.images.map((image, index) => (
                          <button key={image} type="button" aria-label="Open photo" onClick={() => setViewing({ images: event.images, index })}>
                            <img src={image} alt="" className="size-24 rounded-2xl object-cover" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          </section>
          {job.officer && <p className="text-[15px] text-muted">Sent by {job.officer}</p>}
        </div>
      </div>
      <PhotoViewer viewing={viewing} onChange={setViewing} />
      <Dialog open={Boolean(step)} onClose={() => setStep(null)} title={step ? STEPS[step].title : ""}>
        {step && (
          <StepForm
            key={step}
            step={step}
            job={job}
            path={path}
            onClose={() => setStep(null)}
            onDone={() => {
              setIsDeclined(step === "decline")
              setStep(null)
            }}
          />
        )}
      </Dialog>
    </main>
  )
}

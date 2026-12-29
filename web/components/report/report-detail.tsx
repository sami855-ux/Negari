"use client"

import { Clock, EllipsisVertical, Eye, MessageSquare, Navigation, Pencil, Sparkles, ThumbsUp, Trash2, TriangleAlert, UserCog } from "lucide-react"
import { useState } from "react"
import { ReportMap } from "@/components/map"
import { useMe } from "@/components/shell/live"
import { Trail, TrailSteps } from "@/components/trail"
import { Avatar, BackLink, Empty, Failed, SeverityTag, Skeleton, Stars, StatusTag } from "@/components/ui/bits"
import { Button, LinkButton, buttonStyle } from "@/components/ui/button"
import { Menu, MenuItem } from "@/components/ui/menu"
import { ApiError } from "@/lib/api"
import { REPORTS_TITLE, ROLES, SEVERITIES, count, dateTime, place, trailSteps } from "@/lib/format"
import { useGet, useSend } from "@/lib/hooks"
import type { Me, Person, Report } from "@/lib/types"
import { ActionButtons, EditDialog, ReassignDialog, RemoveDialog } from "./actions"
import { Comments } from "./comments"
import { PhotoViewer, type Viewing } from "./photos"

const nextStep = (report: Report, me: Me): string => {
  const can = (action: string) => report.actions?.includes(action as never)
  const { status } = report
  if (can("confirm")) return "The work is finished. Is it really fixed?"
  if (can("provide-info")) return "The officer needs a bit more from you."
  if (can("start")) return "This one is yours. Start when you get there."
  if (me.role === "WORKER" && can("resolve")) return "Working on it? Add photos when it is done."
  if (can("verify") && status === "PENDING") return "Check the details, then verify it."
  if (can("assign") && !report.worker) return "Choose who will fix it."
  return {
    PENDING: "An officer will look at this soon.",
    NEEDS_MORE_INFO: "Waiting for the resident to add details.",
    VERIFIED: report.worker ? "Waiting for the worker to start." : "Waiting for a worker.",
    IN_PROGRESS: "The worker is on it.",
    RESOLVED: report.confirmedAt ? "Fixed and confirmed. All done." : "Waiting for the resident to confirm.",
    REJECTED: "This report was declined.",
  }[status]
}

const PersonLine = ({ label, person, me }: { label: string; person: Person | null | undefined; me: Me }) => (
  <div className="flex items-center gap-3">
    <Avatar person={person ?? null} />
    <div className="min-w-0 grow">
      <p className="truncate text-[15px] font-medium leading-tight">{person?.username ?? "Anonymous"}</p>
      <p className="text-[13px] text-muted">{label}</p>
    </div>
    {person && person.id !== me.id && (
      <LinkButton look="quiet" size="icon" href={`/messages?with=${person.id}`} aria-label={`Message ${person.username}`}>
        <MessageSquare className="size-4" />
      </LinkButton>
    )}
  </div>
)

const Support = ({ report }: { report: Report }) => {
  const { send, isPending } = useSend({ refresh: ["/reports"] })
  return (
    <Button
      size="lg"
      look={report.isSupported ? "plain" : "primary"}
      busy={isPending}
      aria-pressed={report.isSupported}
      className="w-full"
      onClick={() => send({ path: `/reports/${report.id}/support`, method: report.isSupported ? "DELETE" : "PUT" })}
    >
      <ThumbsUp className="size-4" />
      {report.isSupported ? "You have this problem too" : "I have this problem too"}
    </Button>
  )
}

export const ReportDetail = ({ id }: { id: string }) => {
  const me = useMe()
  const { data: report, error, refetch } = useGet<Report>(`/reports/${id}`)
  const [viewing, setViewing] = useState<Viewing>(null)
  const [dialog, setDialog] = useState<"edit" | "reassign" | "remove" | null>(null)

  if (error) {
    return error instanceof ApiError && error.status === 404 ? (
      <Empty icon={Eye} title="This report isn't available">
        It was removed, or it belongs to someone else.
      </Empty>
    ) : (
      <Failed error={error} retry={refetch} />
    )
  }
  if (!report) {
    return (
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]" role="status" aria-label="Loading">
        <Skeleton className="h-120" />
        <Skeleton className="h-80" />
      </div>
    )
  }

  const { actions = [], location, triage } = report
  const isInvolved = report.reporter !== undefined
  const canRemove = actions.includes("delete") || actions.includes("withdraw")
  const hasMenu = actions.includes("edit") || actions.includes("reassign") || canRemove
  const close = () => setDialog(null)
  const isDiverging = triage && (triage.isSpam || triage.severity !== report.severity || (triage.category && triage.category !== report.category?.name))

  return (
    <div className="animate-fade">
      <BackLink href="/reports">{REPORTS_TITLE[me.role]}</BackLink>
      <header className="mb-6 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[26px] font-semibold leading-tight [overflow-wrap:anywhere] sm:text-[30px]">{report.title}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-[15px] text-muted">
            <span className="font-medium tabular-nums text-ink">{report.code}</span>
            <StatusTag status={report.status} />
            <SeverityTag severity={report.severity} />
            {report.category && <span>{report.category.name}</span>}
            {report.supportCount > 0 && (
              <span className="flex items-center gap-1.5">
                <ThumbsUp className="size-4" aria-hidden />
                {count(report.supportCount, "neighbor")} too
              </span>
            )}
          </div>
        </div>
        {hasMenu && (
          <Menu
            trigger={
              <Button look="plain" size="icon" aria-label="More">
                <EllipsisVertical className="size-4" />
              </Button>
            }
          >
            {actions.includes("edit") && (
              <MenuItem onSelect={() => setDialog("edit")}>
                <Pencil />
                Edit
              </MenuItem>
            )}
            {actions.includes("reassign") && (
              <MenuItem onSelect={() => setDialog("reassign")}>
                <UserCog />
                Change the officer
              </MenuItem>
            )}
            {canRemove && (
              <MenuItem danger onSelect={() => setDialog("remove")}>
                <Trash2 />
                {actions.includes("delete") ? "Remove" : "Withdraw"}
              </MenuItem>
            )}
          </Menu>
        )}
      </header>

      {report.status !== "REJECTED" && (
        <div className="card mb-6 px-5 py-4 sm:px-6">
          <TrailSteps steps={trailSteps(report)} />
        </div>
      )}

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="order-2 min-w-0 space-y-6 lg:order-1">
          <section className="card p-5 sm:p-6">
            {report.images.length > 0 && (
              <div className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {report.images.map((image, index) => (
                  <button key={image} type="button" onClick={() => setViewing({ images: report.images, index })} className="overflow-hidden rounded-lg first:col-span-2 first:row-span-2" aria-label="Open photo">
                    <img src={image} alt="" className="aspect-[4/3] size-full object-cover transition-transform duration-300 hover:scale-[1.02]" />
                  </button>
                ))}
              </div>
            )}
            {report.video && <video src={report.video} controls preload="metadata" className="mb-5 max-h-96 w-full rounded-lg bg-black" />}
            <p className="max-w-[68ch] whitespace-pre-line text-base leading-relaxed [overflow-wrap:anywhere]">{report.description}</p>
            {Boolean(report.tags?.length) && <p className="mt-4 text-sm text-muted">{report.tags!.map((tag) => `#${tag}`).join("  ")}</p>}
          </section>

          {report.resolutionNote && (
            <section className="card overflow-hidden">
              <div className="h-1 bg-worker" />
              <div className="p-5 sm:p-6">
                <h2 className="text-lg font-semibold">The result</h2>
                <p className="mt-2 leading-relaxed">{report.resolutionNote}</p>
                {report.resolutionImages.length > 0 && (
                  <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {report.resolutionImages.map((image, index) => (
                      <button key={image} type="button" onClick={() => setViewing({ images: report.resolutionImages, index })} aria-label="Open photo">
                        <img src={image} alt="" className="aspect-[4/3] w-full rounded-lg object-cover" />
                      </button>
                    ))}
                  </div>
                )}
                {report.feedback && (
                  <div className="mt-5 border-t border-line pt-5">
                    <Stars value={report.feedback.rating} />
                    {report.feedback.comment && <p className="mt-2 leading-relaxed">{report.feedback.comment}</p>}
                    {report.feedback.reply && (
                      <p className="mt-3 rounded-lg bg-wash px-3.5 py-2.5 text-[15px] leading-relaxed">
                        <span className="font-medium">Reply from the office: </span>
                        {report.feedback.reply}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </section>
          )}

          <section className="card overflow-hidden">
            <div className="h-64">
              <ReportMap className="!rounded-none" scroll={false} points={[{ key: report.id, title: report.title, status: report.status, ...location }]} />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
              <p className="text-[15px]">{place(report)}</p>
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${location.latitude},${location.longitude}`}
                target="_blank"
                rel="noreferrer"
                className={buttonStyle({ look: "plain", size: "sm" })}
              >
                <Navigation className="size-4" />
                Directions
              </a>
            </div>
          </section>

          {isInvolved && <Comments reportId={report.id} />}
        </div>

        <aside className="order-1 space-y-6 lg:sticky lg:top-6 lg:order-2">
          <section className="card p-5">
            <h2 className="mb-4 text-[17px] font-semibold leading-snug">{nextStep(report, me)}</h2>
            {report.rejectionReason && <p className="mb-4 leading-relaxed text-muted">{report.rejectionReason}</p>}
            {report.dueAt && !["RESOLVED", "REJECTED"].includes(report.status) && (
              <p className={`mb-4 flex items-center gap-2 text-sm ${report.isOverdue ? "font-medium text-danger" : "text-muted"}`}>
                {report.isOverdue ? <TriangleAlert className="size-4" /> : <Clock className="size-4" />}
                {report.isOverdue ? "Was due" : "Due"} {dateTime(report.dueAt)}
              </p>
            )}
            <ActionButtons report={report} />
            {actions.includes("support") && <Support report={report} />}
          </section>

          {isDiverging && actions.includes("verify") && (
            <section className="card p-5 text-[15px]">
              <h2 className="flex items-center gap-2 font-semibold">
                <Sparkles className="size-4 text-role" />
                {triage.isSpam ? "This may be advertising" : "Suggestion"}
              </h2>
              <p className="mt-1.5 leading-relaxed text-muted">
                {[triage.category, `${SEVERITIES[triage.severity]} severity`].filter(Boolean).join(", ")}. {triage.reason}.
              </p>
            </section>
          )}

          {isInvolved && (
            <section className="card space-y-4 p-5">
              <PersonLine label={report.isAnonymous && report.isMine ? "Reporter, hidden from others" : ROLES.CITIZEN.name} person={report.reporter} me={me} />
              {report.officer && <PersonLine label={ROLES.OFFICER.name} person={report.officer} me={me} />}
              {report.worker && <PersonLine label={ROLES.WORKER.name} person={report.worker} me={me} />}
            </section>
          )}

          <section className="card p-5">
            <h2 className="mb-4 font-semibold">History</h2>
            <Trail events={report.trail ?? []} onPhoto={(images, index) => setViewing({ images, index })} />
          </section>
        </aside>
      </div>

      <PhotoViewer viewing={viewing} onChange={setViewing} />
      {dialog === "edit" && <EditDialog report={report} open onClose={close} />}
      {dialog === "reassign" && <ReassignDialog report={report} open onClose={close} />}
      <RemoveDialog report={report} open={dialog === "remove"} onClose={close} />
    </div>
  )
}

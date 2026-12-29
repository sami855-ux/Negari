"use client"

import clsx from "clsx"
import { Building2, Combine, Copy, EllipsisVertical, Eye, MapPin, MessageSquare, Navigation, Pencil, Sparkles, Split, ThumbsUp, Trash2, UserCog } from "lucide-react"
import { useRouter } from "next/navigation"
import { type ReactNode, useState } from "react"
import { toast } from "sonner"
import { ReportMap } from "@/components/map"
import { useMe } from "@/components/shell/live"
import { Trail } from "@/components/trail"
import { Avatar, BackLink, Empty, Failed, SeverityTag, Skeleton, Stars, StatusTag } from "@/components/ui/bits"
import { Button, LinkButton, buttonStyle } from "@/components/ui/button"
import { Menu, MenuItem } from "@/components/ui/menu"
import { ApiError } from "@/lib/api"
import { REPORTS_TITLE, ROLES, SEVERITIES, beyondTitle, count, place, trailSteps } from "@/lib/format"
import { useGet, useSend } from "@/lib/hooks"
import type { Me, Person, Report } from "@/lib/types"
import { ActionButtons, EditDialog, PlaceDialog, RemoveDialog } from "./actions"
import { Comments } from "./comments"
import { Compare } from "./compare"
import { Costs } from "./costs"
import { GiveDialog } from "./give"
import { Now } from "./now"
import { Gallery, PhotoViewer, type Viewing } from "./photos"
import { ProofTag } from "./proof"
import { Similar } from "./similar"

const PersonLine = ({ label, person, me }: { label: string; person: Person | null | undefined; me: Me }) => (
  <li className="flex items-center gap-3.5">
    <Avatar person={person ?? null} />
    <div className="min-w-0 grow">
      <p className="truncate font-semibold leading-tight">{person?.username ?? "Anonymous"}</p>
      <p className="text-[15px] text-muted">{label}</p>
    </div>
    {person && person.id !== me.id && (
      <LinkButton look="plain" size="icon" href={`/messages?with=${person.id}`} aria-label={`Message ${person.username}`}>
        <MessageSquare className="size-4.5" />
      </LinkButton>
    )}
  </li>
)

const CHANNELS = { APP: "", SMS: ", by SMS", TELEGRAM: ", on Telegram" }

const Support = ({ report }: { report: Report }) => {
  const { send, isPending } = useSend({ refresh: ["/reports"] })
  return (
    <Button
      size="lg"
      look={report.isSupported ? "white" : "primary"}
      busy={isPending}
      aria-pressed={report.isSupported}
      className="w-full"
      onClick={() => send({ path: `/reports/${report.id}/support`, method: report.isSupported ? "DELETE" : "PUT" })}
    >
      {!isPending && <ThumbsUp className="size-5" />}
      {report.isSupported ? "You have this problem too" : "I have this problem too"}
    </Button>
  )
}

const Tools = ({ report, onGone }: { report: Report; onGone?: () => void }) => {
  const [dialog, setDialog] = useState<"edit" | "give" | "place" | "remove" | null>(null)
  const separate = useSend({ done: "It is a report of its own again", refresh: ["/reports", "/stats"] })
  const { actions = [] } = report
  const close = () => setDialog(null)
  const copyLink = () =>
    navigator.clipboard
      .writeText(`${window.location.origin}/reports/${report.id}`)
      .then(() => toast.success("Link copied"))
      .catch(() => toast.error("The link couldn't be copied"))
  return (
    <>
      <Menu
        trigger={
          <Button look="plain" size="icon" aria-label="More">
            <EllipsisVertical className="size-5" />
          </Button>
        }
      >
        <MenuItem onSelect={copyLink}>
          <Copy />
          Copy link
        </MenuItem>
        {actions.includes("edit") && (
          <MenuItem onSelect={() => setDialog("edit")}>
            <Pencil />
            Edit
          </MenuItem>
        )}
        {actions.includes("edit") && (
          <MenuItem onSelect={() => setDialog("place")}>
            <MapPin />
            Correct the place
          </MenuItem>
        )}
        {actions.includes("reassign") && (
          <MenuItem onSelect={() => setDialog("give")}>
            <UserCog />
            Give to someone else
          </MenuItem>
        )}
        {actions.includes("separate") && (
          <MenuItem onSelect={() => separate.send({ path: `/reports/${report.id}/separate` })}>
            <Split />
            Take it out again
          </MenuItem>
        )}
        {(actions.includes("delete") || actions.includes("withdraw")) && (
          <MenuItem danger onSelect={() => setDialog("remove")}>
            <Trash2 />
            {actions.includes("delete") ? "Remove" : "Withdraw"}
          </MenuItem>
        )}
      </Menu>
      {dialog === "edit" && <EditDialog report={report} open onClose={close} />}
      {dialog === "place" && <PlaceDialog report={report} open onClose={close} />}
      <GiveDialog report={report} first="officer" open={dialog === "give"} onClose={close} />
      <RemoveDialog report={report} open={dialog === "remove"} onClose={close} onGone={onGone} />
    </>
  )
}

const Block = ({ title, children }: { title: string; children: ReactNode }) => (
  <section>
    <h2 className="mb-4 text-[22px] font-semibold">{title}</h2>
    {children}
  </section>
)

type Props = { id: string; isBeside?: boolean; onGone?: () => void; onMoved?: (id: string) => void }

export const ReportDetail = ({ id, isBeside, onGone, onMoved }: Props) => {
  const me = useMe()
  const router = useRouter()
  const [isPlacing, setIsPlacing] = useState(false)
  const { data: report, error, refetch } = useGet<Report>(`/reports/${id}`)
  const [viewing, setViewing] = useState<Viewing>(null)
  const columns = isBeside ? "space-y-9" : "grid grid-cols-1 items-start gap-x-14 gap-y-9 lg:grid-cols-[minmax(0,1fr)_23rem] xl:grid-cols-[minmax(0,1fr)_26rem]"

  if (error) {
    return error instanceof ApiError && [404, 422].includes(error.status) ? (
      <Empty icon={Eye} title="This report isn't available">
        It was removed, or it belongs to someone else.
      </Empty>
    ) : (
      <Failed error={error} retry={refetch} />
    )
  }
  if (!report) {
    return (
      <div className={columns} role="status" aria-label="Loading">
        <Skeleton className={isBeside ? "h-72" : "h-120"} />
        <Skeleton className="h-80" />
      </div>
    )
  }

  const { actions = [], location, triage, images, resolutionImages } = report
  const isInvolved = report.reporter !== undefined
  const isDiverging = triage && (triage.isSpam || triage.severity !== report.severity || (triage.category && triage.category !== report.category?.name))
  const details = beyondTitle(report)
  const canCompare = images.length > 0 && resolutionImages.length > 0
  const results = canCompare ? resolutionImages.slice(1) : resolutionImages

  const head = (
    <header>
      <div className="flex items-start justify-between gap-5">
        <h1 className={clsx("display min-w-0 [overflow-wrap:anywhere]", isBeside ? "text-[1.75rem] !leading-[1.12]" : "text-[clamp(1.9rem,3.4vw,2.6rem)] !leading-[1.08]")}>{report.title}</h1>
        <Tools report={report} onGone={onGone} />
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-[15px] text-muted">
        <span className="text-ink">
          <StatusTag status={report.status} />
        </span>
        <span className="text-ink">
          <SeverityTag severity={report.severity} />
        </span>
        {report.category && <span>{report.category.name}</span>}
        <span className="font-medium tabular-nums">{report.code}</span>
        {report.supportCount > 0 && (
          <span className="flex items-center gap-1.5">
            <ThumbsUp className="size-4" aria-hidden />
            {count(report.supportCount, "neighbor")} too
          </span>
        )}
        {report.joinedCount > 0 && (
          <span className="flex items-center gap-1.5">
            <Combine className="size-4" aria-hidden />
            {report.joinedCount + 1} reports in one
          </span>
        )}
      </div>
    </header>
  )
  const hero = images.length > 0 && (
    <Gallery images={images} onOpen={(index) => setViewing({ images, index })} className={isBeside ? "h-64" : "h-[clamp(15rem,34vw,27rem)]"} />
  )
  const now = (
    <Now report={report} me={me}>
      <ActionButtons report={report} />
      {actions.includes("support") && <Support report={report} />}
    </Now>
  )
  const story = (details || report.video || Boolean(report.tags?.length)) && (
    <section className="space-y-5">
      {details && <p className="max-w-[65ch] whitespace-pre-line text-lg leading-relaxed [overflow-wrap:anywhere]">{details}</p>}
      {report.video && <video src={report.video} controls preload="metadata" className="max-h-110 w-full rounded-3xl bg-ink" />}
      {Boolean(report.tags?.length) && <p className="text-[15px] text-muted">{report.tags!.map((tag) => `#${tag}`).join("  ")}</p>}
    </section>
  )
  const result = report.resolutionNote && (
    <Block title="The result">
      <p className="mb-4 max-w-[65ch] text-lg leading-relaxed">{report.resolutionNote}</p>
      {report.proof && (
        <div className="mb-4">
          <ProofTag proof={report.proof} />
        </div>
      )}
      {canCompare && <Compare before={images[0]} after={resolutionImages[0]} />}
      {results.length > 0 && (
        <Gallery
          images={results}
          onOpen={(index) => setViewing({ images: resolutionImages, index: index + (canCompare ? 1 : 0) })}
          className={clsx("h-[clamp(13rem,26vw,21rem)]", canCompare && "mt-2")}
        />
      )}
      {report.feedback && (
        <div className="panel mt-4 p-6">
          <Stars value={report.feedback.rating} />
          {report.feedback.comment && <p className="mt-2 text-lg leading-relaxed">{report.feedback.comment}</p>}
          {report.feedback.reply && (
            <p className="mt-4 rounded-3xl bg-white px-5 py-4 leading-relaxed">
              <span className="font-semibold">Reply from the office: </span>
              {report.feedback.reply}
            </p>
          )}
        </div>
      )}
    </Block>
  )
  const where = (
    <Block title="Where">
      <div className={isBeside ? "h-52" : "h-72"}>
        <ReportMap scroll={false} points={[{ key: report.id, title: report.title, status: report.status, ...location }]} />
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p>{place(report)}</p>
          {report.isApproximate && <p className="mt-0.5 text-[15px] text-warn">The resident only named the area.</p>}
        </div>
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
      {report.isApproximate && actions.includes("edit") && (
        <Button className="mt-3 w-full !bg-warn-soft !text-warn hover:!bg-[#f9e7bf]" onClick={() => setIsPlacing(true)}>
          <MapPin className="size-4.5" />
          Set the exact place
        </Button>
      )}
      {isPlacing && <PlaceDialog report={report} open onClose={() => setIsPlacing(false)} />}
    </Block>
  )
  const hint = isDiverging && actions.includes("verify") && (
    <section className="panel p-6">
      <h2 className="flex items-center gap-2.5 text-base font-semibold">
        <Sparkles className="size-5 text-role" />
        {triage.isSpam ? "This may be advertising" : "Suggestion"}
      </h2>
      <p className="mt-1.5 leading-relaxed text-muted">
        {[triage.category, `${SEVERITIES[triage.severity]} severity`].filter(Boolean).join(", ")}. {triage.reason}.
      </p>
    </section>
  )
  const people = isInvolved && (
    <Block title="People">
      <ul className="space-y-4">
        <PersonLine label={report.isAnonymous && report.isMine ? "Reporter, hidden from others" : `${ROLES.CITIZEN.name}${CHANNELS[report.channel ?? "APP"]}`} person={report.reporter} me={me} />
        {report.officer && <PersonLine label={ROLES.OFFICER.name} person={report.officer} me={me} />}
        {report.worker && <PersonLine label={ROLES.WORKER.name} person={report.worker} me={me} />}
        {report.partner && (
          <li className="flex items-center gap-3.5">
            <span data-role="WORKER" className="grid size-11 shrink-0 place-items-center rounded-full bg-role-soft text-role-deep">
              <Building2 className="size-5" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="truncate font-semibold leading-tight">{report.partner.name}</p>
              <p className="text-[15px] text-muted">{["Partner", report.partner.reference].filter(Boolean).join(", ")}</p>
            </div>
          </li>
        )}
      </ul>
    </Block>
  )
  const journey = (
    <Block title="The way so far">
      <Trail
        events={report.trail ?? []}
        next={report.status === "REJECTED" ? [] : trailSteps(report).filter(({ state }) => state === "next")}
        onPhoto={(shown, index) => setViewing({ images: shown, index })}
      />
    </Block>
  )
  const similar = <Similar report={report} onMoved={onMoved ?? ((next) => router.replace(`/reports/${next}`))} />
  const costs = report.costs && (actions.includes("cost") || report.costs.length > 0) && (
    <Block title="Costs">
      <Costs report={report} />
    </Block>
  )
  const comments = isInvolved && <Comments reportId={report.id} />

  return (
    <div className="animate-fade">
      {isBeside ? (
        <div className={columns}>
          {hero}
          {head}
          {now}
          {similar}
          {hint}
          {story}
          {result}
          {where}
          {costs}
          {people}
          {journey}
          {comments}
        </div>
      ) : (
        <>
          <BackLink href="/reports">{REPORTS_TITLE[me.role]}</BackLink>
          <div className="mb-8">{head}</div>
          <div className={columns}>
            <div className="contents min-w-0 lg:block lg:space-y-10">
              {hero && <div className="max-lg:order-1">{hero}</div>}
              <div className="space-y-10 max-lg:order-3">
                {story}
                {result}
                {where}
                {comments}
              </div>
            </div>
            <aside className="contents lg:sticky lg:top-24 lg:block lg:space-y-9">
              <div className="max-lg:order-2">{now}</div>
              <div className="space-y-9 max-lg:order-4">
                {similar}
                {hint}
                {costs}
                {people}
                {journey}
              </div>
            </aside>
          </div>
        </>
      )}
      <PhotoViewer viewing={viewing} onChange={setViewing} />
    </div>
  )
}

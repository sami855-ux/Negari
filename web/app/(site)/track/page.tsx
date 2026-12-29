import type { Metadata } from "next"
import { Combine, Pause, SearchX } from "lucide-react"
import Link from "next/link"
import { TrackForm } from "@/components/landing/track-form"
import { Trail, TrailSteps } from "@/components/trail"
import { StatusTag } from "@/components/ui/bits"
import { HOLD_REASONS, date, dayOf, trailSteps } from "@/lib/format"
import { getPublic } from "@/lib/session"
import type { HoldReason, Status, TrailEvent } from "@/lib/types"

export const metadata: Metadata = { title: "Track a report", description: "Follow a report with its code." }

type Tracked = {
  code: string
  title: string | null
  category: string | null
  area: string | null
  status: Status
  createdAt: string
  resolvedAt: string | null
  hold: { since: string; reason: HoldReason; until: string | null } | null
  joinedTo: string | null
  trail: TrailEvent[]
}

const TrackPage = async ({ searchParams }: PageProps<"/track">) => {
  const { code } = await searchParams
  const wanted = typeof code === "string" ? code.trim().slice(0, 20) : ""
  const report = wanted ? await getPublic<Tracked>(`/track/${encodeURIComponent(wanted)}`) : null
  const has = (type: TrailEvent["type"]) => report?.trail.some((event) => event.type === type)
  const steps = report && trailSteps({ status: report.status, hasWorker: has("ASSIGNED"), confirmedAt: has("CONFIRMED") ? report.resolvedAt : null })
  const isStopped = report?.status === "REJECTED"
  return (
    <main className="mx-auto min-h-[75dvh] max-w-2xl px-5 pb-20 pt-20 sm:pt-28">
      <div className="text-center">
        <h1 className="display text-[clamp(2.75rem,8vw,4.5rem)]">Track a report</h1>
        <p className="mx-auto mb-9 mt-4 max-w-md text-lg leading-relaxed text-muted">Enter the code you got when you sent it. It looks like NG-00042.</p>
      </div>
      <TrackForm key={wanted} code={wanted} />
      {wanted && !report && (
        <p role="status" className="mt-6 flex animate-rise items-center gap-4 rounded-[1.75rem] bg-warn-soft p-6 text-warn">
          <SearchX className="size-6 shrink-0" aria-hidden />
          There is no report with the code {wanted}. Check it and try again.
        </p>
      )}
      {report && steps && (
        <article className="mt-14 animate-rise">
          <header className="mb-7">
            <h2 className="display text-[clamp(1.75rem,4vw,2.4rem)] !leading-tight">{report.title ?? report.category ?? "Report"}</h2>
            <p className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-muted">
              <span className="text-ink">
                <StatusTag status={report.status} />
              </span>
              <span>{[report.area, `sent ${date(report.createdAt)}`].filter(Boolean).join(", ")}</span>
              <span className="font-medium tabular-nums">{report.code}</span>
            </p>
          </header>
          {report.hold && (
            <p className="mb-3 flex items-center gap-4 rounded-[1.75rem] bg-warn-soft p-6 text-warn">
              <Pause className="size-6 shrink-0" aria-hidden />
              <span>
                <strong className="block font-semibold">On hold: {HOLD_REASONS[report.hold.reason].toLowerCase()}</strong>
                {report.hold.until && `Likely until ${dayOf(report.hold.until)}`}
              </span>
            </p>
          )}
          {report.joinedTo && (
            <p className="panel mb-3 flex items-center gap-4 p-6">
              <Combine className="size-6 shrink-0 text-role" aria-hidden />
              <span>
                Several people reported this. Follow the shared report{" "}
                <Link href={`/track?code=${report.joinedTo}`} className="font-semibold text-role hover:underline">
                  {report.joinedTo}
                </Link>
                .
              </span>
            </p>
          )}
          {!isStopped && (
            <div className="panel mb-9 p-6">
              <TrailSteps steps={steps} rest="#dde2e4" labels />
            </div>
          )}
          <Trail events={report.trail} next={isStopped ? [] : steps.filter(({ state }) => state === "next")} />
        </article>
      )}
    </main>
  )
}

export default TrackPage

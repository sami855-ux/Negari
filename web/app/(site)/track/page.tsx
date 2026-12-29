import type { Metadata } from "next"
import { TrackForm } from "@/components/landing/track-form"
import { Trail, TrailSteps } from "@/components/trail"
import { StatusTag } from "@/components/ui/bits"
import { date, trailSteps } from "@/lib/format"
import { getPublic } from "@/lib/session"
import type { Status, TrailEvent } from "@/lib/types"

export const metadata: Metadata = { title: "Track a report", description: "Follow a report with its code." }

type Tracked = {
  code: string
  title: string | null
  category: string | null
  area: string | null
  status: Status
  createdAt: string
  resolvedAt: string | null
  trail: TrailEvent[]
}

const TrackPage = async ({ searchParams }: PageProps<"/track">) => {
  const { code } = await searchParams
  const wanted = typeof code === "string" ? code.trim().slice(0, 20) : ""
  const report = wanted ? await getPublic<Tracked>(`/track/${encodeURIComponent(wanted)}`) : null
  const has = (type: TrailEvent["type"]) => report?.trail.some((event) => event.type === type)
  return (
    <main className="mx-auto min-h-[70dvh] max-w-2xl px-5 py-14 sm:py-20">
      <h1 className="mb-8 text-[clamp(2rem,5vw,3rem)] font-semibold leading-tight !tracking-[-0.035em]">Track a report</h1>
      <TrackForm key={wanted} code={wanted} />
      {wanted && !report && (
        <p role="status" className="mt-8 animate-fade rounded-lg bg-warn-soft px-4 py-3 text-[15px] text-warn">
          There is no report with the code {wanted}. Check it and try again.
        </p>
      )}
      {report && (
        <article className="card mt-8 animate-rise p-5 sm:p-7">
          <header className="mb-6 flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-sm font-medium tabular-nums text-muted">{report.code}</p>
              <h2 className="mt-0.5 text-xl font-semibold">{report.title ?? report.category ?? "Report"}</h2>
              <p className="mt-1 text-[15px] text-muted">{[report.area, `sent ${date(report.createdAt)}`].filter(Boolean).join(", ")}</p>
            </div>
            <StatusTag status={report.status} />
          </header>
          {report.status !== "REJECTED" && (
            <div className="mb-7">
              <TrailSteps steps={trailSteps({ status: report.status, hasWorker: has("ASSIGNED"), confirmedAt: has("CONFIRMED") ? report.resolvedAt : null })} />
            </div>
          )}
          <Trail events={report.trail} />
        </article>
      )}
    </main>
  )
}

export default TrackPage

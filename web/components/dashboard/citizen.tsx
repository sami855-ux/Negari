"use client"

import { ArrowRight, Camera, Inbox, MapPinned } from "lucide-react"
import Link from "next/link"
import { ComingUp } from "@/components/plans/coming-up"
import { Preview, usePreview } from "@/components/report/preview"
import { ReportRow, Voices, besides } from "@/components/report/report-row"
import { Cover, Ring } from "@/components/ring"
import { useMe } from "@/components/shell/live"
import { Empty, Failed, PageHeader, Rows, Section, Skeleton, StatusTag, TextLink } from "@/components/ui/bits"
import { place } from "@/lib/format"
import { useList } from "@/lib/hooks"
import type { Report } from "@/lib/types"

const needsMe = ({ status, confirmedAt }: Report) => status === "NEEDS_MORE_INFO" || (status === "RESOLVED" && !confirmedAt)

type Open = { onOpen: (id: string) => void }

const Waiting = ({ report, onOpen }: { report: Report } & Open) => (
  <Link
    href={`/reports/${report.id}`}
    onClick={besides(onOpen, report.id)}
    className="group flex items-center gap-4 rounded-[1.75rem] bg-role-soft p-4 pr-6 text-role-deep transition-colors hover:bg-[#d6ebdf]"
  >
    <Ring report={report} className="size-18" />
    <span className="min-w-0 grow">
      <span className="block text-lg font-semibold leading-snug">{report.status === "RESOLVED" ? "Is it really fixed?" : "The officer has a question"}</span>
      <span className="block truncate">{report.title}</span>
    </span>
    <ArrowRight className="size-5.5 shrink-0 transition-transform duration-200 group-hover:translate-x-1" aria-hidden />
  </Link>
)

const Neighbor = ({ report, onOpen }: { report: Report } & Open) => (
  <Link href={`/reports/${report.id}`} onClick={besides(onOpen, report.id)} className="group block rounded-3xl">
    <Cover report={report} className="aspect-[4/3] w-full rounded-3xl [&_img]:transition-transform [&_img]:duration-500 [&_img]:ease-out group-hover:[&_img]:scale-[1.04]" />
    <span className="mt-3.5 block truncate font-semibold">{report.title}</span>
    <span className="mt-0.5 block truncate text-[15px] text-muted">{place(report)}</span>
    <span className="mt-1.5 flex items-center justify-between gap-3 text-[15px] text-muted">
      <span className="text-ink">
        <StatusTag status={report.status} />
      </span>
      <Voices count={report.supportCount} />
    </span>
  </Link>
)

export const CitizenDashboard = () => {
  const me = useMe()
  const mine = useList<Report>("/reports?pageSize=30")
  const feed = useList<Report>("/reports/feed?pageSize=9")
  const { openId, open, close } = usePreview()
  const waiting = mine.data?.data.filter(needsMe) ?? []
  const running = mine.data?.data.filter((report) => !needsMe(report) && !["RESOLVED", "REJECTED"].includes(report.status)) ?? []
  const others = feed.data?.data.filter(({ isMine }) => !isMine) ?? []

  return (
    <>
      <PageHeader title={`Hello, ${me.username.split(" ")[0]}`} />
      <div className="stagger space-y-12">
        <div className="space-y-3">
          <Link href="/reports/new" className="group flex flex-wrap items-center gap-x-6 gap-y-4 rounded-4xl bg-role p-6 text-white transition-colors duration-200 hover:bg-role-deep focus-visible:outline-offset-4 sm:p-8">
            <span className="grid size-16 shrink-0 place-items-center rounded-full bg-white/16">
              <Camera className="size-7" aria-hidden />
            </span>
            <span className="min-w-0 grow basis-64">
              <span className="display block text-[clamp(1.6rem,3vw,2.2rem)] !leading-tight">What needs fixing?</span>
              <span className="mt-1 block text-white/85">One photo and one sentence are enough. It takes about a minute.</span>
            </span>
            <span className="grid h-12 place-items-center rounded-full bg-white px-6 font-semibold text-role-deep">Report a problem</span>
          </Link>
          {waiting.map((report) => (
            <Waiting key={report.id} report={report} onOpen={open} />
          ))}
        </div>
        <Section title="Your open reports" more={<TextLink href="/reports">See all</TextLink>}>
          {mine.error ? (
            <Failed error={mine.error} retry={mine.refetch} />
          ) : mine.isPending ? (
            <Rows count={3} />
          ) : running.length ? (
            running.slice(0, 6).map((report) => <ReportRow key={report.id} report={report} isOpen={report.id === openId} onOpen={open} />)
          ) : (
            <Empty icon={Inbox} title="No open reports">
              When you report something, you can follow every step here.
            </Empty>
          )}
        </Section>
        <ComingUp />
        <Section title="From your neighbors" more={<TextLink href="/map">Open the map</TextLink>}>
          {feed.isPending ? (
            <div className="grid grid-cols-1 gap-6 pt-1 sm:grid-cols-2 xl:grid-cols-3" role="status" aria-label="Loading">
              {[0, 1, 2].map((key) => (
                <Skeleton key={key} className="aspect-[4/3]" />
              ))}
            </div>
          ) : others.length ? (
            <div className="grid grid-cols-1 gap-x-6 gap-y-9 pt-1 sm:grid-cols-2 xl:grid-cols-3">
              {others.slice(0, others.length < 6 ? 3 : 6).map((report) => (
                <Neighbor key={report.id} report={report} onOpen={open} />
              ))}
            </div>
          ) : (
            <Empty icon={MapPinned} title="Nothing here yet">
              Verified reports from other people show up here.
            </Empty>
          )}
        </Section>
      </div>
      <Preview openId={openId} ids={[...waiting, ...running, ...others].map(({ id }) => id)} onOpen={open} onClose={close} />
    </>
  )
}

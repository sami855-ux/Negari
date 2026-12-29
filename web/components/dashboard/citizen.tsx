"use client"

import { Inbox, MapPinned, Plus } from "lucide-react"
import Link from "next/link"
import { ReportRow } from "@/components/report/report-row"
import { useMe } from "@/components/shell/live"
import { Empty, Failed, PageHeader, Rows } from "@/components/ui/bits"
import { LinkButton } from "@/components/ui/button"
import { useList } from "@/lib/hooks"
import type { Report } from "@/lib/types"

const needsMe = ({ status, confirmedAt }: Report) => status === "NEEDS_MORE_INFO" || (status === "RESOLVED" && !confirmedAt)

export const CitizenDashboard = () => {
  const me = useMe()
  const mine = useList<Report>("/reports?pageSize=30")
  const feed = useList<Report>("/reports/feed?pageSize=6")
  const waiting = mine.data?.data.filter(needsMe) ?? []
  const open = mine.data?.data.filter((report) => !needsMe(report) && !["RESOLVED", "REJECTED"].includes(report.status)) ?? []
  const others = feed.data?.data.filter(({ isMine }) => !isMine) ?? []

  return (
    <>
      <PageHeader title={`Hello, ${me.username.split(" ")[0]}`}>
        <LinkButton href="/reports/new" size="lg" className="w-full sm:w-auto lg:hidden">
          <Plus className="size-4.5" />
          Report a problem
        </LinkButton>
      </PageHeader>
      <div className="stagger space-y-6">
        {waiting.length > 0 && (
          <section className="card overflow-hidden border-role">
            <h2 className="bg-role-soft px-5 py-4 font-semibold text-role-deep">Waiting for you</h2>
            <div className="divide-y divide-line">
              {waiting.map((report) => (
                <ReportRow key={report.id} report={report} />
              ))}
            </div>
          </section>
        )}
        <section className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <h2 className="text-lg font-semibold">Your open reports</h2>
            <Link href="/reports" className="text-sm font-medium text-role hover:underline">
              See all
            </Link>
          </div>
          {mine.error ? (
            <Failed error={mine.error} retry={mine.refetch} />
          ) : mine.isPending ? (
            <Rows count={3} />
          ) : open.length ? (
            <div className="divide-y divide-line">
              {open.slice(0, 6).map((report) => (
                <ReportRow key={report.id} report={report} />
              ))}
            </div>
          ) : (
            <Empty icon={Inbox} title="No open reports">
              When you report something, you can follow every step here.
            </Empty>
          )}
        </section>
        <section className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <h2 className="text-lg font-semibold">From your neighbors</h2>
            <Link href="/map" className="flex items-center gap-1.5 text-sm font-medium text-role hover:underline">
              <MapPinned className="size-4" />
              Open the map
            </Link>
          </div>
          {feed.isPending ? (
            <Rows count={3} />
          ) : others.length ? (
            <div className="divide-y divide-line">
              {others.map((report) => (
                <ReportRow key={report.id} report={report} />
              ))}
            </div>
          ) : (
            <Empty icon={MapPinned} title="Nothing here yet">
              Verified reports from other people show up here.
            </Empty>
          )}
        </section>
      </div>
    </>
  )
}

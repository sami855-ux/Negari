"use client"

import { Users } from "lucide-react"
import Link from "next/link"
import { Bars } from "@/components/charts/bars"
import { Avatar, Empty, Failed, PageHeader, Rows, Section, Stars } from "@/components/ui/bits"
import { duration } from "@/lib/format"
import { useGet } from "@/lib/hooks"
import type { Person } from "@/lib/types"

type Row = Person & {
  region: { name: string } | null
  isActive: boolean
  open: number
  resolved: number
  overdue: number
  medianHours: number | null
  rating: number | null
  ratings: number
}

const Stat = ({ label, value, href, isBad }: { label: string; value: number; href: string; isBad?: boolean }) => (
  <div className="flex flex-col-reverse">
    <dt className="text-[15px] text-muted">{label}</dt>
    <dd className={`display text-3xl ${isBad ? "text-danger" : ""}`}>
      <Link href={href} className="hover:underline">
        {value}
      </Link>
    </dd>
  </div>
)

export const Performance = () => {
  const { data, error, refetch } = useGet<Row[]>("/stats/officers")
  const regions = useGet<{ id: string; name: string; total: number; open: number; resolved: number }[]>("/stats/regions")
  return (
    <>
      <PageHeader title="Officers" />
      {error ? (
        <Failed error={error} retry={refetch} />
      ) : !data ? (
        <Rows />
      ) : data.length ? (
        <ul className="stagger grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {data.map((officer) => (
            <li key={officer.id} className="panel flex flex-col gap-6 p-6">
              <Link href={`/people/${officer.id}`} className="group flex items-center gap-4 rounded-2xl">
                <Avatar person={officer} size="lg" />
                <span className="min-w-0">
                  <span className="block truncate text-lg font-semibold leading-tight group-hover:underline">{officer.username}</span>
                  <span className="block truncate text-[15px] text-muted">{officer.region?.name ?? "No region"}</span>
                </span>
              </Link>
              <dl className="grid grid-cols-3 gap-2">
                <Stat label="Open" value={officer.open} href={`/reports?officerId=${officer.id}`} />
                <Stat label="Late" value={officer.overdue} href={`/reports?officerId=${officer.id}&overdue=true`} isBad={officer.overdue > 0} />
                <Stat label="Fixed" value={officer.resolved} href={`/reports?officerId=${officer.id}&status=RESOLVED`} />
              </dl>
              <dl className="mt-auto space-y-2 text-[15px]">
                <div className="flex justify-between gap-4">
                  <dt className="text-muted">Usual time to fix</dt>
                  <dd className="font-medium">{duration(officer.medianHours)}</dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-muted">Rating</dt>
                  <dd className="flex items-center gap-2 font-medium">
                    {officer.rating ? (
                      <>
                        <Stars value={officer.rating} />
                        {officer.rating.toFixed(1)}
                      </>
                    ) : (
                      "None yet"
                    )}
                  </dd>
                </div>
              </dl>
            </li>
          ))}
        </ul>
      ) : (
        <Empty icon={Users} title="No officers yet">
          Invite one under People.
        </Empty>
      )}
      {Boolean(regions.data?.length) && (
        <Section title="Open reports by region" className="mt-12 max-w-3xl">
          <Bars
            rows={regions.data!.map(({ id, name, open, total, resolved }) => ({
              key: id,
              label: name,
              value: open,
              note: `${resolved} of ${total} fixed`,
              href: `/reports?regionId=${id}`,
            }))}
          />
        </Section>
      )}
    </>
  )
}

"use client"

import { Users } from "lucide-react"
import Link from "next/link"
import { Bars } from "@/components/charts/bars"
import { Avatar, Empty, Failed, PageHeader, Rows, Stars } from "@/components/ui/bits"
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

export const Performance = () => {
  const { data, error, refetch } = useGet<Row[]>("/stats/officers")
  const regions = useGet<{ id: string; name: string; total: number; open: number; resolved: number }[]>("/stats/regions")
  return (
    <>
      <PageHeader title="Officers" />
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_19rem]">
        <section className="card overflow-x-auto">
          {error ? (
            <Failed error={error} retry={refetch} />
          ) : !data ? (
            <Rows />
          ) : data.length ? (
            <table className="w-full text-[15px]">
              <thead className="border-b border-line text-left text-sm text-muted">
                <tr>
                  {["Officer", "Open", "Late", "Fixed", "Usual time to fix", "Rating"].map((label, index) => (
                    <th key={label} className={`px-3 py-3 font-medium first:pl-5 last:pr-5 sm:px-5 ${index > 0 && index < 4 ? "text-right" : ""} ${index === 4 ? "hidden md:table-cell" : ""}`}>
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.map((officer) => (
                  <tr key={officer.id} className="transition-colors hover:bg-[#fafbfb]">
                    <td className="py-3 pl-5">
                      <Link href={`/people/${officer.id}`} className="flex items-center gap-3">
                        <span className="max-sm:hidden">
                          <Avatar person={officer} />
                        </span>
                        <span>
                          <span className="block font-medium leading-tight">{officer.username}</span>
                          <span className="text-[13px] text-muted">{officer.region?.name ?? "No region"}</span>
                        </span>
                      </Link>
                    </td>
                    <td className="px-3 py-3 text-right sm:px-5 tabular-nums">
                      <Link href={`/reports?officerId=${officer.id}`} className="hover:text-role hover:underline">
                        {officer.open}
                      </Link>
                    </td>
                    <td className={`px-3 py-3 text-right sm:px-5 tabular-nums ${officer.overdue ? "font-medium text-danger" : ""}`}>{officer.overdue}</td>
                    <td className="px-3 py-3 text-right sm:px-5 tabular-nums">{officer.resolved}</td>
                    <td className="hidden px-5 py-3 md:table-cell">{duration(officer.medianHours)}</td>
                    <td className="py-3 pl-3 pr-5 sm:pl-5">
                      {officer.rating ? (
                        <span className="flex items-center gap-2">
                          <span className="tabular-nums">{officer.rating.toFixed(1)}</span>
                          <Stars value={officer.rating} className="max-sm:hidden" />
                        </span>
                      ) : (
                        <span className="text-muted">None yet</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <Empty icon={Users} title="No officers yet">
              Invite one under People.
            </Empty>
          )}
        </section>
        <section className="card p-5">
          <h2 className="mb-4 font-semibold">Open reports by region</h2>
          {regions.data?.length ? (
            <Bars
              rows={regions.data.map(({ id, name, open, total, resolved }) => ({
                key: id,
                label: name,
                value: open,
                note: `${resolved} of ${total} fixed`,
                href: `/reports?regionId=${id}`,
              }))}
            />
          ) : (
            <p className="text-[15px] text-muted">No regions yet.</p>
          )}
        </section>
      </div>
    </>
  )
}

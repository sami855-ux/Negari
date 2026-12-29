"use client"

import { ScrollText } from "lucide-react"
import Link from "next/link"
import { Empty, Failed, PageHeader, Pager, Rows } from "@/components/ui/bits"
import { SearchInput, Select } from "@/components/ui/field"
import { query } from "@/lib/api"
import { ROLES, dateTime } from "@/lib/format"
import { useFilters, useList } from "@/lib/hooks"
import type { Role } from "@/lib/types"

type Entry = {
  id: string
  actorName: string | null
  actorRole: Role | "SYSTEM" | null
  description: string
  targetType: string | null
  targetId: string | null
  createdAt: string
}

const GROUPS = {
  "": "Everything",
  LOGIN: "Sign ins",
  REPORT_SUBMITTED: "New reports",
  STATUS_CHANGED: "Status changes",
  REPORT_ASSIGNED: "Assignments",
  REPORT_ESCALATED: "Late reports",
  USER_INVITED: "Invitations",
  ROLE_CHANGED: "Role changes",
  USER_BANNED: "Paused accounts",
  POLICY_CHANGED: "Permission changes",
  SETTING_CHANGED: "Settings",
  DATA_EXPORTED: "Data exports",
}

const linkOf = ({ targetType, targetId }: Entry) =>
  targetId && targetType === "REPORT" ? `/reports/${targetId}` : targetId && targetType === "USER" ? `/people/${targetId}` : null

export const Activity = () => {
  const { get, set, page } = useFilters()
  const filters = { q: get("q"), action: get("action"), role: get("role") }
  const { data, error, isPending, refetch } = useList<Entry>(`/activity${query({ ...filters, page, pageSize: 40 })}`)
  return (
    <>
      <PageHeader title="Activity" note="Who changed what, and when" />
      <div className="card overflow-hidden">
        <div className="flex flex-wrap gap-2 border-b border-line p-3">
          <SearchInput value={filters.q} onChange={(q) => set({ q })} placeholder="Name, code or words" className="min-w-52 grow" />
          <Select hideLabel label="Kind" value={filters.action} onChange={(event) => set({ action: event.target.value })} className="!h-10 !w-auto text-sm">
            {Object.entries(GROUPS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
          <Select hideLabel label="Role" value={filters.role} onChange={(event) => set({ role: event.target.value })} className="!h-10 !w-auto text-sm">
            <option value="">Any role</option>
            {Object.entries(ROLES).map(([value, { name }]) => (
              <option key={value} value={value}>
                {name}
              </option>
            ))}
            <option value="SYSTEM">Negari itself</option>
          </Select>
        </div>
        {error ? (
          <Failed error={error} retry={refetch} />
        ) : isPending ? (
          <Rows />
        ) : data.data.length ? (
          <ul className="divide-y divide-line">
            {data.data.map((entry) => {
              const link = linkOf(entry)
              const color = entry.actorRole && entry.actorRole !== "SYSTEM" ? ROLES[entry.actorRole].color : "#8b959b"
              return (
                <li key={entry.id} className="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-3 gap-y-1 px-5 py-3 text-[15px] sm:grid-cols-[auto_11rem_minmax(0,1fr)_auto]">
                  <span className="size-2 rounded-full" style={{ background: color }} />
                  <span className="truncate font-medium">{entry.actorName ?? "Negari"}</span>
                  <span className="col-start-2 [overflow-wrap:anywhere] sm:col-start-auto">
                    {link ? (
                      <Link href={link} className="hover:text-role hover:underline">
                        {entry.description}
                      </Link>
                    ) : (
                      entry.description
                    )}
                  </span>
                  <time dateTime={entry.createdAt} className="col-start-2 whitespace-nowrap text-[13px] tabular-nums text-muted sm:col-start-auto">
                    {dateTime(entry.createdAt)}
                  </time>
                </li>
              )
            })}
          </ul>
        ) : (
          <Empty icon={ScrollText} title="Nothing matches" />
        )}
        <Pager meta={data?.meta} onPage={(next) => set({ page: next })} />
      </div>
    </>
  )
}

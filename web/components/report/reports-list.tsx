"use client"

import { Download, Inbox, Plus } from "lucide-react"
import { useMe } from "@/components/shell/live"
import { Empty, Failed, PageHeader, Pager, Rows, Segments } from "@/components/ui/bits"
import { LinkButton, buttonStyle } from "@/components/ui/button"
import { SearchInput, Select } from "@/components/ui/field"
import { query } from "@/lib/api"
import { REPORTS_TITLE, SEVERITIES, count } from "@/lib/format"
import { useFilters, useGet, useList } from "@/lib/hooks"
import type { Category, PageMeta, Region, Report, Status } from "@/lib/types"
import { ReportRow } from "./report-row"

const VIEWS = [
  { value: "", label: "All", statuses: ["PENDING", "NEEDS_MORE_INFO", "VERIFIED", "IN_PROGRESS", "RESOLVED", "REJECTED"] },
  { value: "PENDING", label: "To review", statuses: ["PENDING"] },
  { value: "NEEDS_MORE_INFO", label: "Needs details", statuses: ["NEEDS_MORE_INFO"] },
  { value: "VERIFIED", label: "Verified", statuses: ["VERIFIED"] },
  { value: "IN_PROGRESS", label: "In progress", statuses: ["IN_PROGRESS"] },
  { value: "RESOLVED", label: "Fixed", statuses: ["RESOLVED"] },
  { value: "REJECTED", label: "Declined", statuses: ["REJECTED"] },
]
const WORKER_VIEWS = VIEWS.filter(({ value }) => ["", "VERIFIED", "IN_PROGRESS", "RESOLVED"].includes(value)).map((view) =>
  view.value === "VERIFIED" ? { ...view, label: "To start" } : view
)

export const ReportsList = () => {
  const me = useMe()
  const { get, set, page } = useFilters()
  const isStaff = me.role === "OFFICER" || me.role === "ADMIN"
  const filters = {
    status: get("status"),
    severity: get("severity"),
    categoryId: get("categoryId"),
    regionId: get("regionId"),
    overdue: get("overdue"),
    unassigned: get("unassigned"),
    workerId: get("workerId"),
    officerId: get("officerId"),
    q: get("q"),
    sort: get("sort") || (me.role === "WORKER" ? "due" : ""),
  }
  const { data, error, isPending, isPlaceholderData, refetch } = useList<Report, PageMeta & { statuses: Partial<Record<Status, number>> }>(
    `/reports${query({ ...filters, page })}`
  )
  const categories = useGet<Category[]>("/categories")
  const regions = useGet<Region[]>(me.role === "ADMIN" ? "/regions" : null)
  const statuses = data?.meta.statuses
  const views = (me.role === "WORKER" ? WORKER_VIEWS : VIEWS).map((view) => ({
    ...view,
    count: statuses && view.statuses.reduce((sum, status) => sum + (statuses[status as Status] ?? 0), 0),
  }))
  const isFiltered = Object.entries(filters).some(([key, value]) => key !== "sort" && value)
  const special = filters.overdue ? "Only late reports" : filters.unassigned ? "Only reports without a worker" : null

  return (
    <>
      <PageHeader title={REPORTS_TITLE[me.role]} note={data && count(data.meta.total, "report")}>
        {me.role === "CITIZEN" && (
          <LinkButton href="/reports/new" className="lg:hidden">
            <Plus className="size-4" />
            Report a problem
          </LinkButton>
        )}
        {isStaff && me.permissions.canExportReports && (
          <a href={`/api/reports/export.csv${query(filters)}`} download className={buttonStyle({ look: "plain" })}>
            <Download className="size-4" />
            Download CSV
          </a>
        )}
      </PageHeader>

      <div className="card overflow-hidden">
        <div className="space-y-3 border-b border-line p-3">
          <Segments label="Status" value={filters.status} onChange={(status) => set({ status })} options={views} />
          <div className="flex flex-wrap gap-2">
            <SearchInput value={filters.q} onChange={(q) => set({ q })} placeholder="Title, place or code" className="min-w-52 grow" />
            <Select hideLabel label="Severity" value={filters.severity} onChange={(event) => set({ severity: event.target.value })} className="!h-10 !w-auto text-sm">
              <option value="">Any severity</option>
              {Object.entries(SEVERITIES).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
            <Select hideLabel label="Category" value={filters.categoryId} onChange={(event) => set({ categoryId: event.target.value })} className="!h-10 !w-auto max-w-44 text-sm">
              <option value="">Any category</option>
              {categories.data?.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </Select>
            {regions.data && (
              <Select hideLabel label="Region" value={filters.regionId} onChange={(event) => set({ regionId: event.target.value })} className="!h-10 !w-auto max-w-44 text-sm">
                <option value="">Any region</option>
                {regions.data.map(({ id, name }) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </Select>
            )}
            <Select hideLabel label="Order" value={filters.sort || "newest"} onChange={(event) => set({ sort: event.target.value })} className="!h-10 !w-auto text-sm">
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="due">Due first</option>
              <option value="support">Most supported</option>
            </Select>
          </div>
          {special && (
            <button type="button" onClick={() => set({ overdue: null, unassigned: null })} className="inline-flex h-7 items-center gap-1.5 rounded-md bg-role-soft px-2.5 text-[13px] font-medium text-role-deep">
              {special}
              <span aria-hidden>&times;</span>
              <span className="sr-only">Remove this filter</span>
            </button>
          )}
        </div>
        {error ? (
          <Failed error={error} retry={refetch} />
        ) : isPending ? (
          <Rows />
        ) : data.data.length ? (
          <div className="divide-y divide-line transition-opacity data-[stale=true]:opacity-55" data-stale={isPlaceholderData}>
            {data.data.map((report) => (
              <ReportRow key={report.id} report={report} showWorker={isStaff} />
            ))}
          </div>
        ) : isFiltered ? (
          <Empty icon={Inbox} title="Nothing matches">
            Try another word or remove a filter.
          </Empty>
        ) : (
          <Empty icon={Inbox} title={me.role === "CITIZEN" ? "You haven't reported anything yet" : me.role === "WORKER" ? "No tasks yet" : "No reports yet"}>
            {me.role === "CITIZEN" ? "Seen a pothole or a dark street? Your first report takes about a minute." : "New ones show up here by themselves."}
          </Empty>
        )}
        <Pager meta={data?.meta} onPage={(next) => set({ page: next })} />
      </div>
    </>
  )
}

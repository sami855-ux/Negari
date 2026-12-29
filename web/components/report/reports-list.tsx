"use client"

import { Columns3, Download, Inbox, List, X } from "lucide-react"
import { useMe } from "@/components/shell/live"
import { Chips, Empty, Failed, PageHeader, Pager, Rows, Switcher } from "@/components/ui/bits"
import { Button, LinkButton, buttonStyle } from "@/components/ui/button"
import { Filter, SearchInput } from "@/components/ui/field"
import { query } from "@/lib/api"
import { REPORTS_TITLE, SEVERITIES, count } from "@/lib/format"
import { useFilters, useGet, useList } from "@/lib/hooks"
import type { Category, PageMeta, Region, Report, Status, Team } from "@/lib/types"
import { Board } from "./board"
import { Preview, usePreview } from "./preview"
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
const NONE = { status: null, severity: null, categoryId: null, regionId: null, overdue: null, unassigned: null, held: null, danger: null, teamId: null, workerId: null, officerId: null, q: null }

const SPECIAL = { overdue: "Late", unassigned: "Without a worker", held: "On hold", danger: "Emergencies" }
const NO_SPECIAL = { overdue: null, unassigned: null, held: null, danger: null }

export const ReportsList = () => {
  const me = useMe()
  const { get, set, page } = useFilters()
  const { openId, open, close } = usePreview()
  const isStaff = me.role === "OFFICER" || me.role === "ADMIN"
  const isBoard = isStaff && get("view") === "board"
  const filters = {
    status: get("status"),
    severity: get("severity"),
    categoryId: get("categoryId"),
    regionId: get("regionId"),
    overdue: get("overdue"),
    unassigned: get("unassigned"),
    held: get("held"),
    danger: get("danger"),
    teamId: get("teamId"),
    workerId: get("workerId"),
    officerId: get("officerId"),
    q: get("q"),
    sort: get("sort") || (me.role === "WORKER" ? "due" : ""),
  }
  const { data, error, isPending, isPlaceholderData, refetch } = useList<Report, PageMeta & { statuses: Partial<Record<Status, number>> }>(
    isBoard ? null : `/reports${query({ ...filters, page })}`
  )
  const categories = useGet<Category[]>("/categories")
  const regions = useGet<Region[]>(me.role === "ADMIN" ? "/regions" : null)
  const statuses = data?.meta.statuses
  const views = (me.role === "WORKER" ? WORKER_VIEWS : VIEWS).map((view) => ({
    ...view,
    count: statuses && view.statuses.reduce((sum, status) => sum + (statuses[status as Status] ?? 0), 0),
  }))
  const isFiltered = Object.keys(NONE).some((key) => filters[key as keyof typeof NONE])
  const teams = useGet<Team[]>(filters.teamId ? "/teams" : null)
  const only = Object.keys(SPECIAL).find((key) => filters[key as keyof typeof SPECIAL]) ?? ""

  return (
    <>
      <PageHeader title={REPORTS_TITLE[me.role]} note={data && count(data.meta.total, "report")}>
        {isStaff && (
          <Switcher
            label="View"
            value={isBoard ? "board" : "list"}
            onChange={(view) => set({ view: view === "board" ? view : null, status: null })}
            options={[
              { value: "list", label: "List", icon: List },
              { value: "board", label: "Board", icon: Columns3 },
            ]}
          />
        )}
        {isStaff && me.permissions.canExportReports && (
          <a href={`/api/reports/export.csv${query(filters)}`} download title="Download CSV" className={buttonStyle({ look: "plain", className: "max-sm:!w-11 max-sm:!px-0" })}>
            <Download className="size-4.5" />
            <span className="max-sm:sr-only">Download CSV</span>
          </a>
        )}
      </PageHeader>

      <div className="mb-5 space-y-3">
        {!isBoard && <Chips label="Status" value={filters.status} onChange={(status) => set({ status })} options={views} />}
        <div className="flex flex-wrap gap-2">
          <SearchInput key={filters.q ? "filled" : "empty"} value={filters.q} onChange={(q) => set({ q })} placeholder="Title, place or code" className="min-w-60 grow sm:max-w-sm" />
          <div className="no-bar -mx-4 flex gap-2 overflow-x-auto px-4 max-sm:w-[calc(100%+2rem)] sm:mx-0 sm:flex-wrap sm:px-0">
            <Filter label="Severity" value={filters.severity} onChange={(event) => set({ severity: event.target.value })}>
              <option value="">Any severity</option>
              {Object.entries(SEVERITIES).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Filter>
            <Filter label="Category" value={filters.categoryId} onChange={(event) => set({ categoryId: event.target.value })}>
              <option value="">Any category</option>
              {categories.data?.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </Filter>
            {regions.data && (
              <Filter label="Region" value={filters.regionId} onChange={(event) => set({ regionId: event.target.value })}>
                <option value="">Any region</option>
                {regions.data.map(({ id, name }) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </Filter>
            )}
            {isStaff && !filters.teamId && (
              <Filter label="Only" value={only} onChange={(event) => set({ ...NO_SPECIAL, ...(event.target.value && { [event.target.value]: "true" }) })}>
                <option value="">All of them</option>
                {Object.entries(SPECIAL).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Filter>
            )}
            {!isBoard && (
              <Filter label="Order" value={get("sort")} onChange={(event) => set({ sort: event.target.value })}>
                <option value="">{me.role === "WORKER" ? "Due first" : "Newest first"}</option>
                {me.role === "WORKER" && <option value="newest">Newest first</option>}
                <option value="oldest">Oldest first</option>
                {me.role !== "WORKER" && <option value="due">Due first</option>}
                <option value="support">Most supported</option>
              </Filter>
            )}
          </div>
          {filters.teamId && (
            <Button className="!bg-role-soft !text-role-deep" onClick={() => set({ teamId: null })}>
              {teams.data?.find(({ id }) => id === filters.teamId)?.name ?? "One team"}
              <X className="size-4" aria-hidden />
              <span className="sr-only">Remove this filter</span>
            </Button>
          )}
          {isFiltered && (
            <Button look="quiet" onClick={() => set(NONE)}>
              Clear all
            </Button>
          )}
        </div>
      </div>

      {isBoard ? (
        <Board filters={{ ...filters, status: "", sort: "" }} onOpen={open} />
      ) : error ? (
        <Failed error={error} retry={refetch} />
      ) : isPending ? (
        <Rows />
      ) : data.data.length ? (
        <div className="transition-opacity data-[stale=true]:opacity-55" data-stale={isPlaceholderData}>
          {data.data.map((report) => (
            <ReportRow key={report.id} report={report} showWorker={isStaff} isOpen={report.id === openId} onOpen={open} />
          ))}
        </div>
      ) : isFiltered ? (
        <Empty icon={Inbox} title="Nothing matches">
          <p>Try another word or remove a filter.</p>
          <Button look="plain" className="mt-5" onClick={() => set(NONE)}>
            Clear all
          </Button>
        </Empty>
      ) : (
        <Empty icon={Inbox} title={me.role === "CITIZEN" ? "You haven't reported anything yet" : me.role === "WORKER" ? "No tasks yet" : "No reports yet"}>
          <p>{me.role === "CITIZEN" ? "Seen a pothole or a dark street? Your first report takes about a minute." : "New ones show up here by themselves."}</p>
          {me.role === "CITIZEN" && (
            <LinkButton href="/reports/new" className="mt-5">
              Report a problem
            </LinkButton>
          )}
        </Empty>
      )}
      {!isBoard && <Pager meta={data?.meta} onPage={(next) => set({ page: next })} />}
      <Preview openId={openId} ids={isBoard ? [] : (data?.data.map(({ id }) => id) ?? [])} onOpen={open} onClose={close} />
    </>
  )
}

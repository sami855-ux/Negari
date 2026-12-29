import type { EventType, Report, Role, Severity, Status } from "./types"

export const ROLES: Record<Role, { name: string; color: string }> = {
  CITIZEN: { name: "Resident", color: "var(--color-citizen)" },
  WORKER: { name: "Worker", color: "var(--color-worker)" },
  OFFICER: { name: "Officer", color: "var(--color-officer)" },
  ADMIN: { name: "Administrator", color: "var(--color-admin)" },
}

export const REPORTS_TITLE: Record<Role, string> = {
  CITIZEN: "My reports",
  WORKER: "Tasks",
  OFFICER: "Reports",
  ADMIN: "Reports",
}

export const STATUSES: Record<Status, string> = {
  PENDING: "Waiting for review",
  NEEDS_MORE_INFO: "Needs details",
  VERIFIED: "Verified",
  IN_PROGRESS: "In progress",
  RESOLVED: "Fixed",
  REJECTED: "Declined",
}

/** The color of whoever acts next. A report that waits for its reporter is hollow, so no two marks differ by a close shade alone. */
export const STATUS_COLORS: Record<Status, string> = {
  PENDING: "#59636a",
  NEEDS_MORE_INFO: "radial-gradient(circle, #fff 34%, #59636a 38%)",
  VERIFIED: "#1d5fd6",
  IN_PROGRESS: "#c2570c",
  RESOLVED: "#0b7a4b",
  REJECTED: "#9aa4aa",
}

export const SEVERITIES: Record<Severity, string> = { LOW: "Low", MEDIUM: "Medium", HIGH: "High", CRITICAL: "Critical" }

export const EVENTS: Record<EventType, string> = {
  REPORTED: "Reported",
  VERIFIED: "Verified",
  INFO_REQUESTED: "More details asked for",
  INFO_PROVIDED: "Details added",
  REJECTED: "Declined",
  ASSIGNED: "Given to a worker",
  STARTED: "Work started",
  PROGRESS: "Update",
  RESOLVED: "Fixed",
  CONFIRMED: "Confirmed by the resident",
  REOPENED: "Reopened",
  ESCALATED: "Past its due time",
}

export const PERMISSIONS: [string, string][] = [
  ["canViewReports", "See reports"],
  ["canVerifyReports", "Verify, decline and edit reports"],
  ["canAssignReports", "Give reports to workers"],
  ["canUpdateReportStatus", "Start, finish and reopen work"],
  ["canDeleteReports", "Delete reports"],
  ["canExportReports", "Download reports"],
  ["canViewAnalytics", "See statistics"],
  ["canRespondToFeedback", "Reply to feedback"],
  ["canManageFeedback", "Delete feedback"],
  ["canSendNotifications", "Send announcements"],
  ["canViewUsers", "See people"],
  ["canEditUsers", "Edit people"],
  ["canSuspendUsers", "Pause and remove accounts"],
  ["canAssignUserRoles", "Invite people and change roles"],
  ["canManageCategories", "Manage categories"],
  ["canManageSettings", "Manage regions and settings"],
  ["canToggleSystemPolicy", "Change what roles can do"],
]

const day = new Intl.DateTimeFormat("en", { day: "numeric", month: "short", year: "numeric" })
const dayTime = new Intl.DateTimeFormat("en", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })
const time = new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit" })
const relative = new Intl.RelativeTimeFormat("en", { numeric: "auto" })

export const date = (value: string | Date) => day.format(new Date(value))
export const dateTime = (value: string | Date) => dayTime.format(new Date(value))
export const clock = (value: string | Date) => time.format(new Date(value))

const STEPS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["day", 86_400],
  ["hour", 3600],
  ["minute", 60],
]

export const ago = (value: string | Date) => {
  const seconds = (new Date(value).getTime() - Date.now()) / 1000
  if (Math.abs(seconds) > 30 * 86_400) return date(value)
  const [unit, size] = STEPS.find(([, length]) => Math.abs(seconds) >= length) ?? ["second", 1]
  return unit === "second" ? "just now" : relative.format(Math.round(seconds / size), unit)
}

export const duration = (hours: number | null | undefined) => {
  if (hours === null || hours === undefined) return "No data yet"
  if (hours < 1) return "Under an hour"
  if (hours < 48) return `${Math.round(hours)} ${Math.round(hours) === 1 ? "hour" : "hours"}`
  return `${Math.round(hours / 24)} days`
}

export const distance = (meters: number) => (meters < 1000 ? `${meters} m` : `${(meters / 1000).toFixed(1)} km`)

export const count = (value: number, one: string, many = `${one}s`) => `${value.toLocaleString("en")} ${value === 1 ? one : many}`

export const place = ({ location, region }: Pick<Report, "location" | "region">) =>
  [location.address, location.area ?? region?.name].filter(Boolean).join(", ") || location.city || "Pinned on the map"

export type StepState = { label: string; role: Role; state: "done" | "now" | "next" }

export const trailSteps = (report: Pick<Report, "status" | "worker" | "confirmedAt"> & { hasWorker?: boolean }): StepState[] => {
  const steps: [string, Role][] = [
    ["Reported", "CITIZEN"],
    ["Verified", "OFFICER"],
    ["Assigned", "OFFICER"],
    ["In progress", "WORKER"],
    ["Fixed", "WORKER"],
    ["Confirmed", "CITIZEN"],
  ]
  const done = {
    PENDING: 1,
    NEEDS_MORE_INFO: 1,
    REJECTED: 1,
    VERIFIED: report.worker || report.hasWorker ? 3 : 2,
    IN_PROGRESS: 4,
    RESOLVED: report.confirmedAt ? 6 : 5,
  }[report.status]
  return steps.map(([label, role], index) => ({ label, role, state: index < done - 1 ? "done" : index === done - 1 ? "now" : "next" }))
}

/** A report starts with one text. Its first sentence becomes the title. */
export const titleOf = (text: string) => {
  const whole = text.trim().replace(/\s+/g, " ")
  const first = text.trim().split(/(?<=[.!?።])\s|\n/)[0].replace(/[.።]$/, "").trim()
  const line = first.length < 4 ? whole : first
  if (line.length <= 90) return line
  return `${line.slice(0, 90).replace(/\s+\S*$/, "")}…`
}

/** What a description says beyond the title above it. */
export const beyondTitle = ({ title, description }: { title: string; description: string }) => {
  if (!description.startsWith(title)) return description
  return description.slice(title.length).replace(/^[\s.!?።]+/, "")
}

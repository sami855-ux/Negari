import prisma from "../lib/prisma.js"

export const PERMISSIONS = [
  "canViewReports",
  "canVerifyReports",
  "canAssignReports",
  "canUpdateReportStatus",
  "canDeleteReports",
  "canExportReports",
  "canViewUsers",
  "canEditUsers",
  "canSuspendUsers",
  "canAssignUserRoles",
  "canManageCategories",
  "canManageSettings",
  "canToggleSystemPolicy",
  "canViewAnalytics",
  "canSendNotifications",
  "canRespondToFeedback",
  "canManageFeedback",
  "canPlanWork",
]

const allow = (...names) => Object.fromEntries(PERMISSIONS.map((name) => [name, names.includes(name)]))

export const DEFAULTS = {
  CITIZEN: allow(),
  WORKER: allow("canUpdateReportStatus"),
  OFFICER: allow(
    "canViewReports",
    "canVerifyReports",
    "canAssignReports",
    "canUpdateReportStatus",
    "canExportReports",
    "canViewAnalytics",
    "canSendNotifications",
    "canRespondToFeedback",
    "canPlanWork"
  ),
  ADMIN: allow(...PERMISSIONS),
}

// An admin can never switch off the two permissions needed to switch things back on.
const LOCKED = { ADMIN: ["canToggleSystemPolicy", "canAssignUserRoles"] }

let cache = null

export const clearPolicyCache = () => (cache = null)

export const loadPolicies = async () => {
  if (cache && cache.expires > Date.now()) return cache.value
  const rows = await prisma.systemPolicy.findMany({ where: { isActive: true } })
  const value = structuredClone(DEFAULTS)
  for (const row of rows) {
    for (const name of PERMISSIONS) {
      if (typeof row.permissions?.[name] === "boolean") value[row.role][name] = row.permissions[name]
    }
  }
  for (const [role, names] of Object.entries(LOCKED)) names.forEach((name) => (value[role][name] = true))
  cache = { value, expires: Date.now() + 30_000 }
  return value
}

export const permissionsFor = async (role) => (await loadPolicies())[role]

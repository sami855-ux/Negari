import type { Metadata } from "next"
import { CitizenDashboard } from "@/components/dashboard/citizen"
import { StaffDashboard } from "@/components/dashboard/staff"
import { WorkerDashboard } from "@/components/dashboard/worker"
import { ReportsList } from "@/components/report/reports-list"
import { requireMe } from "@/lib/session"

export const metadata: Metadata = { title: "Overview" }

const DashboardPage = async () => {
  const { role, permissions } = await requireMe()
  if (role === "CITIZEN") return <CitizenDashboard />
  if (role === "WORKER") return <WorkerDashboard />
  return permissions.canViewAnalytics ? <StaffDashboard /> : <ReportsList />
}

export default DashboardPage

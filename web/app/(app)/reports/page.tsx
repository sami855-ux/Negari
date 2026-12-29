import type { Metadata } from "next"
import { ReportsList } from "@/components/report/reports-list"

export const metadata: Metadata = { title: "Reports" }

const ReportsPage = () => <ReportsList />

export default ReportsPage

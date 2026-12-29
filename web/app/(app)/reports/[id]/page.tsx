import type { Metadata } from "next"
import { ReportDetail } from "@/components/report/report-detail"

export const metadata: Metadata = { title: "Report" }

const ReportPage = async ({ params }: PageProps<"/reports/[id]">) => <ReportDetail id={(await params).id} />

export default ReportPage

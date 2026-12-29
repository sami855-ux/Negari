import type { Metadata } from "next"
import { NewReport } from "@/components/report/new-report"
import { requireMe } from "@/lib/session"

export const metadata: Metadata = { title: "Report a problem" }

const NewReportPage = async () => {
  await requireMe({ roles: ["CITIZEN"] })
  return <NewReport />
}

export default NewReportPage

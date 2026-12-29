import type { Metadata } from "next"
import { CostsPage } from "@/components/insights/costs"
import { requireMe } from "@/lib/session"

export const metadata: Metadata = { title: "Costs" }

const Page = async () => {
  await requireMe({ roles: ["OFFICER", "ADMIN"], permission: "canViewAnalytics" })
  return <CostsPage />
}

export default Page

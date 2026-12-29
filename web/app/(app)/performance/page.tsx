import type { Metadata } from "next"
import { Performance } from "@/components/people/performance"
import { requireMe } from "@/lib/session"

export const metadata: Metadata = { title: "Officers" }

const Page = async () => {
  await requireMe({ roles: ["ADMIN"], permission: "canViewAnalytics" })
  return <Performance />
}

export default Page

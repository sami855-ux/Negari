import type { Metadata } from "next"
import { Activity } from "@/components/admin/activity"
import { requireMe } from "@/lib/session"

export const metadata: Metadata = { title: "Activity" }

const Page = async () => {
  await requireMe({ roles: ["ADMIN"] })
  return <Activity />
}

export default Page

import type { Metadata } from "next"
import { Teams } from "@/components/admin/teams"
import { requireMe } from "@/lib/session"

export const metadata: Metadata = { title: "Teams" }

const Page = async () => {
  await requireMe({ permission: "canManageSettings" })
  return <Teams />
}

export default Page

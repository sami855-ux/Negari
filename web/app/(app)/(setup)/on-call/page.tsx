import type { Metadata } from "next"
import { OnCall } from "@/components/admin/on-call"
import { requireMe } from "@/lib/session"

export const metadata: Metadata = { title: "On call" }

const Page = async () => {
  await requireMe({ roles: ["OFFICER", "ADMIN"] })
  return <OnCall />
}

export default Page

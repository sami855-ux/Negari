import type { Metadata } from "next"
import { People } from "@/components/people/people"
import { requireMe } from "@/lib/session"

export const metadata: Metadata = { title: "People" }

const Page = async () => {
  await requireMe({ permission: "canViewUsers" })
  return <People />
}

export default Page

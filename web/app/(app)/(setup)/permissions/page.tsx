import type { Metadata } from "next"
import { Permissions } from "@/components/admin/permissions"
import { requireMe } from "@/lib/session"

export const metadata: Metadata = { title: "Permissions" }

const Page = async () => {
  await requireMe({ permission: "canToggleSystemPolicy" })
  return <Permissions />
}

export default Page

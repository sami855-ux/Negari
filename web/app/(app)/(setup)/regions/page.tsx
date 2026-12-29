import type { Metadata } from "next"
import { Regions } from "@/components/admin/regions"
import { requireMe } from "@/lib/session"

export const metadata: Metadata = { title: "Regions" }

const Page = async () => {
  await requireMe({ permission: "canManageSettings" })
  return <Regions />
}

export default Page

import type { Metadata } from "next"
import { SettingsPage } from "@/components/admin/settings"
import { requireMe } from "@/lib/session"

export const metadata: Metadata = { title: "Settings" }

const Page = async () => {
  await requireMe({ roles: ["ADMIN"], permission: "canManageSettings" })
  return <SettingsPage />
}

export default Page

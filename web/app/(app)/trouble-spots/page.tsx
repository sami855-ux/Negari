import type { Metadata } from "next"
import { TroubleSpots } from "@/components/insights/trouble-spots"
import { requireMe } from "@/lib/session"

export const metadata: Metadata = { title: "Trouble spots" }

const Page = async () => {
  await requireMe({ roles: ["OFFICER", "ADMIN"], permission: "canViewAnalytics" })
  return <TroubleSpots />
}

export default Page

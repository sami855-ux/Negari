import type { Metadata } from "next"
import { Planned } from "@/components/plans/planned"
import { requireMe } from "@/lib/session"

export const metadata: Metadata = { title: "Planned work" }

const Page = async () => {
  await requireMe()
  return <Planned />
}

export default Page

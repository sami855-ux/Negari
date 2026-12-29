import type { Metadata } from "next"
import { FeedbackList } from "@/components/admin/feedback"
import { requireMe } from "@/lib/session"

export const metadata: Metadata = { title: "Feedback" }

const Page = async () => {
  await requireMe({ roles: ["OFFICER", "ADMIN"] })
  return <FeedbackList />
}

export default Page

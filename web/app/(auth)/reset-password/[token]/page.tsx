import type { Metadata } from "next"
import { ResetForm } from "@/components/auth/reset-form"

export const metadata: Metadata = { title: "Choose a password", referrer: "no-referrer" }

const ResetPage = async ({ params, searchParams }: PageProps<"/reset-password/[token]">) => (
  <ResetForm token={(await params).token} isWelcome={Boolean((await searchParams).welcome)} />
)

export default ResetPage

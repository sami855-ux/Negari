import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { VerifyForm } from "@/components/auth/verify-form"

export const metadata: Metadata = { title: "Confirm your email" }

const VerifyPage = async ({ searchParams }: PageProps<"/verify">) => {
  const { email } = await searchParams
  if (typeof email !== "string") redirect("/signup")
  return <VerifyForm email={email} />
}

export default VerifyPage

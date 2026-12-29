import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { VerifyForm } from "@/components/auth/verify-form"

export const metadata: Metadata = { title: "Enter your code" }

const VerifyPage = async ({ searchParams }: PageProps<"/verify">) => {
  const { to } = await searchParams
  if (typeof to !== "string") redirect("/signup")
  return <VerifyForm contact={to} />
}

export default VerifyPage

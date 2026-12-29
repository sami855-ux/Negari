import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { LoginForm } from "@/components/auth/login-form"
import { safePath } from "@/lib/navigate"
import { getMe } from "@/lib/session"

export const metadata: Metadata = { title: "Sign in" }

const LoginPage = async ({ searchParams }: PageProps<"/login">) => {
  const { expired, reset, next } = await searchParams
  const goal = safePath(next)
  if (await getMe().catch(() => null)) redirect(goal)
  return <LoginForm goal={goal} note={expired ? "You were signed out. Sign in to go on." : reset ? "Your new password is saved. Sign in with it." : null} />
}

export default LoginPage

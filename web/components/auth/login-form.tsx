"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { type FormEvent, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input, PasswordInput } from "@/components/ui/field"
import { ApiError, api } from "@/lib/api"
import { loadPage } from "@/lib/navigate"
import { OtherWays } from "./other-ways"
import { Heading, Note } from "./parts"

export const LoginForm = ({ note, goal }: { note: string | null; goal: string }) => {
  const router = useRouter()
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const email = String(form.get("email"))
    setBusy(true)
    setError("")
    try {
      await api("/auth/login", { body: { email, password: form.get("password") } })
      loadPage(goal)
    } catch (reason) {
      if (reason instanceof ApiError && reason.code === "EMAIL_NOT_VERIFIED") {
        return router.push(`/verify?email=${encodeURIComponent(email)}`)
      }
      setError((reason as Error).message)
      setBusy(false)
    }
  }

  return (
    <>
      <Heading title="Sign in" />
      {note && !error && <Note>{note}</Note>}
      {error && <Note bad>{error}</Note>}
      <form onSubmit={submit} className="space-y-4">
        <Input label="Email" name="email" type="email" autoComplete="email" required autoFocus />
        <PasswordInput label="Password" name="password" autoComplete="current-password" required />
        <p className="text-right text-sm">
          <Link href="/forgot-password" className="font-medium text-role hover:underline">
            Forgot your password?
          </Link>
        </p>
        <Button type="submit" size="lg" busy={busy} className="w-full">
          Sign in
        </Button>
      </form>
      <OtherWays goal={goal} />
      <p className="mt-8 text-[15px] text-muted">
        New here?{" "}
        <Link href="/signup" className="font-medium text-role hover:underline">
          Create an account
        </Link>
      </p>
    </>
  )
}

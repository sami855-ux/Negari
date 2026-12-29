"use client"

import Link from "next/link"
import { type FormEvent, useState } from "react"
import { Heading, Note } from "@/components/auth/parts"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/field"
import { useSend } from "@/lib/hooks"

const ForgotPasswordPage = () => {
  const [email, setEmail] = useState("")
  const { send, isPending, isSuccess, error } = useSend()
  const submit = (event: FormEvent) => {
    event.preventDefault()
    send({ path: "/auth/forgot-password", body: { email } })
  }
  if (isSuccess) {
    return (
      <Heading title="Check your email">
        If <strong className="font-medium text-ink">{email}</strong> has an account, a link to choose a new password is on its way. It
        works for 15 minutes.
      </Heading>
    )
  }
  return (
    <>
      <Heading title="Forgot your password?">Enter your email and we will send you a link to choose a new one.</Heading>
      {error && <Note bad>{error.message}</Note>}
      <form onSubmit={submit} className="space-y-4">
        <Input label="Email" type="email" autoComplete="email" required autoFocus value={email} onChange={(event) => setEmail(event.target.value)} />
        <Button type="submit" size="lg" busy={isPending} className="w-full">
          Send the link
        </Button>
      </form>
      <Link href="/login" className="mt-8 text-[15px] font-medium text-role hover:underline">
        Back to sign in
      </Link>
    </>
  )
}

export default ForgotPasswordPage

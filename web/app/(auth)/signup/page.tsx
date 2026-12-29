"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import type { FormEvent } from "react"
import { ContactInput } from "@/components/auth/contact-input"
import { OtherWays } from "@/components/auth/other-ways"
import { Heading, Note } from "@/components/auth/parts"
import { Button } from "@/components/ui/button"
import { Input, PasswordInput } from "@/components/ui/field"
import { useSend } from "@/lib/hooks"

const SignupPage = () => {
  const router = useRouter()
  const { send, isPending, error, fields } = useSend<{ contact: string }>({
    onDone: ({ contact }) => router.push(`/verify?to=${encodeURIComponent(contact)}`),
  })
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    send({ path: "/auth/register", body: Object.fromEntries(new FormData(event.currentTarget)) })
  }
  const hasFields = Object.keys(fields).length > 0
  return (
    <>
      <Heading title="Create your account">Report problems near you and hear back when they are fixed.</Heading>
      {error && !hasFields && <Note bad>{error.message}</Note>}
      <form onSubmit={submit} className="space-y-5">
        <Input label="Your name" name="username" autoComplete="name" required error={fields.username} />
        <ContactInput error={fields.contact} />
        <PasswordInput
          label="Password"
          name="password"
          autoComplete="new-password"
          minLength={8}
          required
          hint="At least 8 characters"
          error={fields.password}
        />
        <Button type="submit" size="lg" busy={isPending} className="w-full">
          Create account
        </Button>
      </form>
      <OtherWays />
      <p className="mt-9 text-muted">
        Already have one?{" "}
        <Link href="/login" className="font-semibold text-role hover:underline">
          Sign in
        </Link>
      </p>
    </>
  )
}

export default SignupPage

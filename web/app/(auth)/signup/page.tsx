"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import type { FormEvent } from "react"
import { OtherWays } from "@/components/auth/other-ways"
import { Heading, Note } from "@/components/auth/parts"
import { Button } from "@/components/ui/button"
import { Input, PasswordInput } from "@/components/ui/field"
import { useSend } from "@/lib/hooks"

const SignupPage = () => {
  const router = useRouter()
  const { send, isPending, error, fields } = useSend<{ email: string }>({
    onDone: ({ email }) => router.push(`/verify?email=${encodeURIComponent(email)}`),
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
      <form onSubmit={submit} className="space-y-4">
        <Input label="Your name" name="username" autoComplete="name" required error={fields.username} />
        <Input label="Email" name="email" type="email" autoComplete="email" required error={fields.email} />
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
      <p className="mt-8 text-[15px] text-muted">
        Already have one?{" "}
        <Link href="/login" className="font-medium text-role hover:underline">
          Sign in
        </Link>
      </p>
    </>
  )
}

export default SignupPage

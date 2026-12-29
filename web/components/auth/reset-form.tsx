"use client"

import { useRouter } from "next/navigation"
import type { FormEvent } from "react"
import { Button } from "@/components/ui/button"
import { PasswordInput } from "@/components/ui/field"
import { useSend } from "@/lib/hooks"
import { Heading, Note } from "./parts"

export const ResetForm = ({ token, isWelcome }: { token: string; isWelcome: boolean }) => {
  const router = useRouter()
  const { send, isPending, error, fields } = useSend({ onDone: () => router.push("/login?reset=1") })
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    send({ path: "/auth/reset-password", body: { token, password: new FormData(event.currentTarget).get("password") } })
  }
  return (
    <>
      <Heading title={isWelcome ? "Welcome to Negari" : "Choose a new password"}>
        {isWelcome ? "Set a password to open your account." : "You will be signed out on your other devices."}
      </Heading>
      {error && !fields.password && <Note bad>{fields.token ?? error.message}</Note>}
      <form onSubmit={submit} className="space-y-4">
        <PasswordInput
          label="New password"
          name="password"
          autoComplete="new-password"
          minLength={8}
          required
          autoFocus
          hint="At least 8 characters"
          error={fields.password}
        />
        <Button type="submit" size="lg" busy={isPending} className="w-full">
          Save password
        </Button>
      </form>
    </>
  )
}

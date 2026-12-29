"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { type FormEvent, useState } from "react"
import { Button } from "@/components/ui/button"
import { PasswordInput } from "@/components/ui/field"
import { useSend } from "@/lib/hooks"
import { CodeInput } from "./code-input"
import { ContactInput, isPhone, useTakesPhones } from "./contact-input"
import { Heading, Note } from "./parts"

const CodeForm = ({ contact }: { contact: string }) => {
  const router = useRouter()
  const { send, isPending, error, fields } = useSend({ onDone: () => router.push("/login?reset=1") })
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    send({ path: "/auth/reset-password", body: { contact, ...Object.fromEntries(new FormData(event.currentTarget)) } })
  }
  return (
    <>
      <Heading title="Check your messages">
        If <strong className="font-medium text-ink">{contact}</strong> has an account, a 6 digit code is on its way. It works for 10 minutes.
      </Heading>
      {error && !fields.password && <Note bad>{fields.code ?? error.message}</Note>}
      <form onSubmit={submit} className="space-y-5">
        <CodeInput />
        <PasswordInput label="New password" name="password" autoComplete="new-password" minLength={8} required hint="At least 8 characters" error={fields.password} />
        <Button type="submit" size="lg" busy={isPending} className="w-full">
          Save password
        </Button>
      </form>
    </>
  )
}

export const ForgotForm = () => {
  const [contact, setContact] = useState("")
  const takesPhones = useTakesPhones()
  const { send, isPending, isSuccess, error, fields } = useSend()
  const submit = (event: FormEvent) => {
    event.preventDefault()
    send({ path: "/auth/forgot-password", body: { contact } })
  }
  if (isSuccess && isPhone(contact)) return <CodeForm contact={contact} />
  if (isSuccess) {
    return (
      <Heading title="Check your email">
        If <strong className="font-medium text-ink">{contact}</strong> has an account, a link to choose a new password is on its way. It
        works for 15 minutes.
      </Heading>
    )
  }
  return (
    <>
      <Heading title="Forgot your password?">
        {takesPhones ? "Enter your email or phone number and choose a new one." : "Enter your email and we will send you a link to choose a new one."}
      </Heading>
      {error && !fields.contact && <Note bad>{error.message}</Note>}
      <form onSubmit={submit} className="space-y-5">
        <ContactInput autoFocus value={contact} onChange={(event) => setContact(event.target.value)} error={fields.contact} />
        <Button type="submit" size="lg" busy={isPending} className="w-full">
          Continue
        </Button>
      </form>
      <Link href="/login" className="mt-9 font-semibold text-role hover:underline">
        Back to sign in
      </Link>
    </>
  )
}

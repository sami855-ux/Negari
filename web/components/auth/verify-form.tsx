"use client"

import { type FormEvent, useEffect, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/field"
import { useSend } from "@/lib/hooks"
import { loadPage } from "@/lib/navigate"
import { Heading, Note } from "./parts"

const WAIT = 45

export const VerifyForm = ({ email }: { email: string }) => {
  const form = useRef<HTMLFormElement>(null)
  const [wait, setWait] = useState(WAIT)
  const verify = useSend({ onDone: () => loadPage("/dashboard") })
  const resend = useSend({ done: "A new code is on its way", onDone: () => setWait(WAIT) })

  useEffect(() => {
    if (!wait) return
    const timer = setTimeout(() => setWait(wait - 1), 1000)
    return () => clearTimeout(timer)
  }, [wait])

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    verify.send({ path: "/auth/verify", body: { email, code: new FormData(event.currentTarget).get("code") } })
  }

  return (
    <>
      <Heading title="Check your email">
        We sent a 6 digit code to <strong className="font-medium text-ink">{email}</strong>. It works for 10 minutes.
      </Heading>
      {verify.error && <Note bad>{verify.fields.code ?? verify.error.message}</Note>}
      <form ref={form} onSubmit={submit} className="space-y-5">
        <Input
          label="Code"
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="\d{6}"
          maxLength={6}
          required
          autoFocus
          onChange={(event) => event.target.value.length === 6 && form.current?.requestSubmit()}
          className="!h-18 text-center !text-3xl font-semibold tracking-[0.4em] tabular-nums"
        />
        <Button type="submit" size="lg" busy={verify.isPending} className="w-full">
          Confirm
        </Button>
      </form>
      <Button
        look="quiet"
        className="mt-4 self-center"
        disabled={wait > 0}
        busy={resend.isPending}
        onClick={() => resend.send({ path: "/auth/verify/resend", body: { email } })}
      >
        {wait > 0 ? `Send a new code in ${wait}s` : "Send a new code"}
      </Button>
    </>
  )
}

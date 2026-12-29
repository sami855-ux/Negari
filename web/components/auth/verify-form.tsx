"use client"

import { type FormEvent, useEffect, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { useSend } from "@/lib/hooks"
import { loadPage } from "@/lib/navigate"
import { CodeInput } from "./code-input"
import { isPhone } from "./contact-input"
import { Heading, Note } from "./parts"

const WAIT = 45

export const VerifyForm = ({ contact }: { contact: string }) => {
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
    verify.send({ path: "/auth/verify", body: { contact, code: new FormData(event.currentTarget).get("code") } })
  }

  return (
    <>
      <Heading title={isPhone(contact) ? "Check your messages" : "Check your email"}>
        We sent a 6 digit code to <strong className="font-medium text-ink">{contact}</strong>. It works for 10 minutes.
      </Heading>
      {verify.error && <Note bad>{verify.fields.code ?? verify.error.message}</Note>}
      <form ref={form} onSubmit={submit} className="space-y-5">
        <CodeInput onChange={(event) => event.target.value.length === 6 && form.current?.requestSubmit()} />
        <Button type="submit" size="lg" busy={verify.isPending} className="w-full">
          Confirm
        </Button>
      </form>
      <Button
        look="quiet"
        className="mt-4 self-center"
        disabled={wait > 0}
        busy={resend.isPending}
        onClick={() => resend.send({ path: "/auth/verify/resend", body: { contact } })}
      >
        {wait > 0 ? `Send a new code in ${wait}s` : "Send a new code"}
      </Button>
    </>
  )
}

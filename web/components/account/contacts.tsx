"use client"

import { Mail, Smartphone } from "lucide-react"
import { useRouter } from "next/navigation"
import { type FormEvent, useState } from "react"
import { CodeInput } from "@/components/auth/code-input"
import { useTakesPhones } from "@/components/auth/contact-input"
import { useMe } from "@/components/shell/live"
import { Button } from "@/components/ui/button"
import { Dialog, DialogActions } from "@/components/ui/dialog"
import { Input } from "@/components/ui/field"
import { useSend } from "@/lib/hooks"

type Kind = "email" | "phone"
const KINDS = {
  email: { label: "Email", icon: Mail, add: "Add an email", change: "Change your email", field: { type: "email", autoComplete: "email" } },
  phone: { label: "Phone number", icon: Smartphone, add: "Add a phone number", change: "Change your phone number", field: { type: "tel", autoComplete: "tel", placeholder: "0911 234 567" } },
} as const

const ContactForm = ({ kind, onClose }: { kind: Kind; onClose: () => void }) => {
  const router = useRouter()
  const [contact, setContact] = useState("")
  const [isSent, setIsSent] = useState(false)
  const ask = useSend({ onDone: () => setIsSent(true) })
  const verify = useSend({
    done: `${KINDS[kind].label} saved`,
    onDone: () => {
      router.refresh()
      onClose()
    },
  })
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!isSent) return ask.send({ path: "/me/contact", body: { contact } })
    verify.send({ path: "/me/contact/verify", body: { contact, code: new FormData(event.currentTarget).get("code") } })
  }
  return (
    <form onSubmit={submit} className="space-y-5">
      {isSent ? (
        <>
          <p className="text-muted">
            We sent a 6 digit code to <strong className="font-medium text-ink">{contact}</strong>.
          </p>
          <CodeInput error={verify.fields.code} />
        </>
      ) : (
        <Input key="contact" label={KINDS[kind].label} required autoFocus value={contact} onChange={(event) => setContact(event.target.value)} error={ask.fields.contact} {...KINDS[kind].field} />
      )}
      <DialogActions onClose={onClose}>
        <Button type="submit" busy={ask.isPending || verify.isPending}>
          {isSent ? "Confirm" : "Send a code"}
        </Button>
      </DialogActions>
    </form>
  )
}

/** Both work for signing in, and a code proves that they are yours. */
export const Contacts = () => {
  const me = useMe()
  const takesPhones = useTakesPhones()
  const [editing, setEditing] = useState<Kind | null>(null)
  const kinds: Kind[] = takesPhones || me.phone ? ["email", "phone"] : ["email"]
  return (
    <>
      <ul className="panel divide-y-2 divide-white px-6">
        {kinds.map((kind) => {
          const { label, icon: Icon, add, change } = KINDS[kind]
          return (
            <li key={kind} className="flex items-center gap-4 py-4">
              <Icon className="size-5 shrink-0 text-role" aria-hidden />
              <span className="min-w-0 grow">
                <span className="block text-[15px] text-muted">{label}</span>
                <span className="block truncate font-medium">{me[kind] ?? "Not added"}</span>
              </span>
              <Button look="white" size="sm" aria-label={me[kind] ? change : add} onClick={() => setEditing(kind)}>
                {me[kind] ? "Change" : "Add"}
              </Button>
            </li>
          )
        })}
      </ul>
      <Dialog open={Boolean(editing)} onClose={() => setEditing(null)} title={editing ? KINDS[editing][me[editing] ? "change" : "add"] : ""}>
        {editing && <ContactForm kind={editing} onClose={() => setEditing(null)} />}
      </Dialog>
    </>
  )
}

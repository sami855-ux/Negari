"use client"

import { Camera, LoaderCircle } from "lucide-react"
import { useRouter } from "next/navigation"
import { type FormEvent, useRef, useState } from "react"
import { useMe } from "@/components/shell/live"
import { Avatar, RoleTag, Section } from "@/components/ui/bits"
import { Button } from "@/components/ui/button"
import { Dialog, DialogActions } from "@/components/ui/dialog"
import { Input, PasswordInput, Select } from "@/components/ui/field"
import { toForm } from "@/lib/api"
import { date } from "@/lib/format"
import { useGet, useSend } from "@/lib/hooks"
import { loadPage } from "@/lib/navigate"
import { shrink } from "@/lib/shrink"
import { Away } from "./away"
import { Contacts } from "./contacts"

export const Profile = () => {
  const me = useMe()
  const router = useRouter()
  const isResident = me.role === "CITIZEN"
  const regions = useGet<{ id: string; name: string }[]>(isResident ? "/public/regions" : null)
  const [isClosing, setIsClosing] = useState(false)
  const passwordForm = useRef<HTMLFormElement>(null)
  const details = useSend({ done: "Saved", onDone: () => router.refresh() })
  const picture = useSend({ done: "New picture saved", onDone: () => router.refresh() })
  const password = useSend({
    done: "Password saved. Your other devices are signed out.",
    onDone: () => {
      passwordForm.current?.reset()
      router.refresh()
    },
  })
  const closing = useSend({ onDone: () => loadPage("/") })
  const values = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    return Object.fromEntries(new FormData(event.currentTarget))
  }

  return (
    <>
      <h1 className="sr-only">Profile</h1>
      <div className="mx-auto max-w-2xl">
        <header className="mb-12 flex flex-col items-center text-center">
          <label className="group relative cursor-pointer rounded-full has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-role" title="Change picture">
            <span className="block [&_span]:!size-32 [&_span]:!text-4xl">
              <Avatar person={me} size="xl" />
            </span>
            <span className="absolute bottom-0 right-0 grid size-11 place-items-center rounded-full bg-role text-white ring-4 ring-white transition-colors group-hover:bg-role-deep">
              {picture.isPending ? <LoaderCircle className="size-5 animate-spin" aria-hidden /> : <Camera className="size-5" aria-hidden />}
              <span className="sr-only">{picture.isPending ? "Saving" : "Change picture"}</span>
            </span>
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={async ({ target }) => {
                const file = target.files?.[0]
                target.value = ""
                if (file) picture.send({ path: "/me/avatar", body: toForm({}, { avatar: [await shrink(file)] }) })
              }}
            />
          </label>
          <p className="display mt-6 text-[2.2rem]">{me.username}</p>
          <p className="mt-3 flex flex-wrap justify-center gap-x-5 gap-y-1 text-[15px] text-muted">
            <RoleTag role={me.role} />
            {[me.team?.name, me.region?.name].filter(Boolean).map((name) => (
              <span key={name}>{name}</span>
            ))}
            <span>Since {date(me.createdAt)}</span>
          </p>
        </header>
        <div className="space-y-12">
          {!isResident && (
            <Section title="Time off">
              <Away />
            </Section>
          )}
          <Section title="Your details">
            <form
              className="space-y-5"
              onSubmit={(event) => {
                const { username, regionId } = values(event)
                details.send({ path: "/me", method: "PATCH", body: { username, ...(isResident && { regionId: regionId || null }) } })
              }}
            >
              <Input label="Name" name="username" defaultValue={me.username} required error={details.fields.username} />
              {Boolean(regions.data?.length) && (
                <Select label="Your area" name="regionId" defaultValue={me.region?.id ?? ""} hint="You hear about planned work there." error={details.fields.regionId}>
                  <option value="">Not chosen</option>
                  {regions.data!.map(({ id, name }) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
                </Select>
              )}
              <Button type="submit" busy={details.isPending}>
                Save
              </Button>
            </form>
          </Section>
          <Section title="How you sign in">
            <Contacts />
          </Section>
          <Section title={me.hasPassword ? "Password" : "Add a password"}>
            <form ref={passwordForm} className="space-y-5" onSubmit={(event) => password.send({ path: "/me/password", method: "PUT", body: values(event) })}>
              {me.hasPassword && <PasswordInput label="Current password" name="currentPassword" autoComplete="current-password" required error={password.fields.currentPassword} />}
              <PasswordInput label="New password" name="password" autoComplete="new-password" minLength={8} required hint="At least 8 characters" error={password.fields.password} />
              <Button type="submit" busy={password.isPending}>
                {me.hasPassword ? "Change password" : "Save password"}
              </Button>
            </form>
          </Section>
          <section className="panel flex flex-wrap items-center justify-between gap-5 p-6 sm:p-7">
            <div className="grow basis-72">
              <h2 className="text-lg font-semibold">Close your account</h2>
              <p className="mt-1 max-w-sm text-[15px] leading-relaxed text-muted">Your name, email and picture are removed. Your reports stay without a name.</p>
            </div>
            <Button look="white" className="!text-danger" onClick={() => setIsClosing(true)}>
              Close account
            </Button>
          </section>
        </div>
      </div>
      <Dialog open={isClosing} onClose={() => setIsClosing(false)} title="Close your account?" description="This can't be undone.">
        <form className="space-y-5" onSubmit={(event) => closing.send({ path: "/me", method: "DELETE", body: values(event) })}>
          {me.hasPassword && <PasswordInput label="Your password" name="currentPassword" autoComplete="current-password" required error={closing.fields.currentPassword} />}
          <DialogActions onClose={() => setIsClosing(false)}>
            <Button type="submit" look="danger" busy={closing.isPending}>
              Close account
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </>
  )
}

"use client"

import { Camera } from "lucide-react"
import { useRouter } from "next/navigation"
import { type FormEvent, useRef, useState } from "react"
import { useMe } from "@/components/shell/live"
import { Avatar, PageHeader, RoleTag } from "@/components/ui/bits"
import { Button } from "@/components/ui/button"
import { Dialog } from "@/components/ui/dialog"
import { Input, PasswordInput } from "@/components/ui/field"
import { toForm } from "@/lib/api"
import { date } from "@/lib/format"
import { useSend } from "@/lib/hooks"
import { loadPage } from "@/lib/navigate"
import { shrink } from "@/lib/shrink"

export const Profile = () => {
  const me = useMe()
  const router = useRouter()
  const [isClosing, setIsClosing] = useState(false)
  const passwordForm = useRef<HTMLFormElement>(null)
  const details = useSend({ done: "Saved", onDone: () => router.refresh() })
  const picture = useSend({ done: "New picture saved", onDone: () => router.refresh() })
  const password = useSend({ done: "Password changed. Your other devices are signed out.", onDone: () => passwordForm.current?.reset() })
  const closing = useSend({ onDone: () => loadPage("/") })
  const values = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    return Object.fromEntries(new FormData(event.currentTarget))
  }

  return (
    <>
      <PageHeader title="Profile" />
      <div className="max-w-2xl space-y-6">
        <section className="card p-5 sm:p-7">
          <div className="mb-7 flex items-center gap-5">
            <Avatar person={me} size="xl" />
            <div>
              <p className="text-lg font-semibold">{me.username}</p>
              <p className="flex flex-wrap gap-x-3 text-[15px] text-muted">
                <RoleTag role={me.role} />
                {me.region?.name}
                <span>Since {date(me.createdAt)}</span>
              </p>
              <label className="mt-2 inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-role hover:underline has-focus-visible:outline-2">
                <Camera className="size-4" />
                {picture.isPending ? "Saving" : "Change picture"}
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
            </div>
          </div>
          <form className="space-y-4" onSubmit={(event) => details.send({ path: "/me", method: "PATCH", body: values(event) })}>
            <Input label="Name" name="username" defaultValue={me.username} required error={details.fields.username} />
            <Input label="Email" value={me.email ?? "You sign in with Telegram"} readOnly disabled className="!bg-wash" />
            <Button type="submit" busy={details.isPending}>
              Save
            </Button>
          </form>
        </section>

        <section className="card p-5 sm:p-7">
          <h2 className="mb-5 text-lg font-semibold">Password</h2>
          <form ref={passwordForm} className="space-y-4" onSubmit={(event) => password.send({ path: "/me/password", method: "PUT", body: values(event) })}>
            <PasswordInput
              label="Current password"
              name="currentPassword"
              autoComplete="current-password"
              hint="Leave empty if you have only used Google or Telegram"
              error={password.fields.currentPassword}
            />
            <PasswordInput label="New password" name="password" autoComplete="new-password" minLength={8} required hint="At least 8 characters" error={password.fields.password} />
            <Button type="submit" busy={password.isPending}>
              Change password
            </Button>
          </form>
        </section>

        <section className="card flex flex-wrap items-center justify-between gap-4 p-5 sm:p-7">
          <div>
            <h2 className="font-semibold">Close your account</h2>
            <p className="mt-1 max-w-sm text-[15px] text-muted">Your name, email and picture are removed. Your reports stay without a name.</p>
          </div>
          <Button look="plain" className="!text-danger" onClick={() => setIsClosing(true)}>
            Close account
          </Button>
        </section>
      </div>
      <Dialog open={isClosing} onClose={() => setIsClosing(false)} title="Close your account?" description="This can't be undone.">
        <form className="space-y-5" onSubmit={(event) => closing.send({ path: "/me", method: "DELETE", body: values(event) })}>
          <PasswordInput label="Your password" name="currentPassword" autoComplete="current-password" error={closing.fields.currentPassword} />
          <div className="flex justify-end gap-2">
            <Button look="plain" onClick={() => setIsClosing(false)}>
              Cancel
            </Button>
            <Button type="submit" look="danger" busy={closing.isPending}>
              Close account
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  )
}

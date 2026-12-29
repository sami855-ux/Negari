"use client"

import clsx from "clsx"
import { Bell, CheckCheck, Megaphone, X } from "lucide-react"
import { type FormEvent, useState } from "react"
import { useMe } from "@/components/shell/live"
import { NoticeRow } from "@/components/shell/notices"
import { Empty, Failed, PageHeader, Pager, Rows } from "@/components/ui/bits"
import { Button } from "@/components/ui/button"
import { Dialog, DialogActions } from "@/components/ui/dialog"
import { Input, Select, Textarea } from "@/components/ui/field"
import { count } from "@/lib/format"
import { useGet, useList, useSend } from "@/lib/hooks"
import type { Notice, PageMeta, Region } from "@/lib/types"

const Announce = ({ open, onClose }: { open: boolean; onClose: () => void }) => {
  const me = useMe()
  const isAdmin = me.role === "ADMIN"
  const regions = useGet<Region[]>(open && isAdmin ? "/regions" : null)
  const { send, isPending, fields } = useSend<{ sent: number }>({ onDone: onClose, done: "Announcement sent" })
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const { title, message, role, regionId } = Object.fromEntries(new FormData(event.currentTarget))
    send({ path: "/notifications/announce", body: { title, message, role: role || undefined, regionId: regionId || undefined } })
  }
  return (
    <Dialog open={open} onClose={onClose} title="Send an announcement" description={isAdmin ? undefined : `It goes to people in ${me.region?.name ?? "your region"}.`}>
      <form onSubmit={submit} className="space-y-4">
        <Input label="Title" name="title" placeholder="No water on Friday" maxLength={80} required error={fields.title} />
        <Textarea label="Message" name="message" maxLength={500} required error={fields.message} />
        <div className={clsx("grid gap-4", isAdmin && "sm:grid-cols-2")}>
          <Select label="Who gets it" name="role" defaultValue="">
            <option value="">Everyone</option>
            <option value="CITIZEN">Residents</option>
            <option value="WORKER">Workers</option>
            <option value="OFFICER">Officers</option>
          </Select>
          {isAdmin && (
            <Select label="Where" name="regionId" defaultValue="">
              <option value="">All regions</option>
              {regions.data?.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </Select>
          )}
        </div>
        <DialogActions onClose={onClose}>
          <Button type="submit" busy={isPending}>
            Send
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}

export const Notifications = () => {
  const me = useMe()
  const [page, setPage] = useState(1)
  const [isAnnouncing, setIsAnnouncing] = useState(false)
  const { data, error, isPending, refetch } = useList<Notice, PageMeta & { unread: number }>(`/notifications?page=${page}`)
  const { send } = useSend({ refresh: ["/notifications"] })
  return (
    <>
      <PageHeader title="Notifications" note={data && (data.meta.unread ? count(data.meta.unread, "new one", "new ones") : "You have seen everything")}>
        {Boolean(data?.meta.unread) && (
          <Button look="plain" onClick={() => send({ path: "/notifications/read-all" })}>
            <CheckCheck className="size-4.5" />
            Mark all as read
          </Button>
        )}
        {me.permissions.canSendNotifications && (
          <Button onClick={() => setIsAnnouncing(true)}>
            <Megaphone className="size-4.5" />
            Announce
          </Button>
        )}
      </PageHeader>
      {error ? (
        <Failed error={error} retry={refetch} />
      ) : isPending ? (
        <Rows />
      ) : data.data.length ? (
        <ul className="-mx-3 max-w-4xl">
          {data.data.map((notice) => (
            <NoticeRow key={notice.id} notice={notice}>
              <Button
                look="quiet"
                size="icon"
                aria-label="Remove notification"
                className="mr-2 mt-3.5 text-muted transition-opacity hover:!bg-press focus-visible:opacity-100 lg:opacity-0 lg:group-hover:opacity-100"
                onClick={() => send({ path: `/notifications/${notice.id}`, method: "DELETE" })}
              >
                <X className="size-4.5" />
              </Button>
            </NoticeRow>
          ))}
        </ul>
      ) : (
        <Empty icon={Bell} title="Nothing yet">
          News about your reports and messages lands here.
        </Empty>
      )}
      <Pager meta={data?.meta} onPage={setPage} />
      <Announce open={isAnnouncing} onClose={() => setIsAnnouncing(false)} />
    </>
  )
}

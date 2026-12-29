"use client"

import clsx from "clsx"
import { Bell, CheckCheck, Megaphone, X } from "lucide-react"
import Link from "next/link"
import { type FormEvent, useState } from "react"
import { noticeLink, useMe } from "@/components/shell/live"
import { Empty, Failed, PageHeader, Pager, Rows } from "@/components/ui/bits"
import { Button } from "@/components/ui/button"
import { Dialog } from "@/components/ui/dialog"
import { Input, Select, Textarea } from "@/components/ui/field"
import { ago, count } from "@/lib/format"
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
        <div className="flex justify-end gap-2 pt-1">
          <Button look="plain" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" busy={isPending}>
            Send
          </Button>
        </div>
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
            <CheckCheck className="size-4" />
            Mark all as read
          </Button>
        )}
        {me.permissions.canSendNotifications && (
          <Button onClick={() => setIsAnnouncing(true)}>
            <Megaphone className="size-4" />
            Announce
          </Button>
        )}
      </PageHeader>
      <div className="card overflow-hidden">
        {error ? (
          <Failed error={error} retry={refetch} />
        ) : isPending ? (
          <Rows />
        ) : data.data.length ? (
          <ul className="divide-y divide-line">
            {data.data.map((notice) => {
              const link = noticeLink(notice)
              const read = () => !notice.isRead && send({ path: `/notifications/${notice.id}/read` })
              const content = (
                <>
                  <span className={clsx("mt-2 size-2 shrink-0 rounded-full", notice.isRead ? "bg-transparent" : "bg-role")}>
                    {!notice.isRead && <span className="sr-only">New</span>}
                  </span>
                  <span className="min-w-0 grow">
                    <span className={clsx("block", !notice.isRead && "font-medium")}>{notice.title}</span>
                    <span className="mt-0.5 block text-[15px] text-muted [overflow-wrap:anywhere]">{notice.message}</span>
                    <span className="mt-1 block text-[13px] text-muted">
                      {ago(notice.createdAt)}
                      {notice.metadata.code && `, ${notice.metadata.code}`}
                    </span>
                  </span>
                </>
              )
              const row = "flex min-w-0 grow gap-3 py-4 pl-4 text-left focus-visible:-outline-offset-2"
              return (
                <li key={notice.id} className="group flex items-start pr-2 transition-colors hover:bg-[#fafbfb]">
                  {link ? (
                    <Link href={link} onClick={read} className={row}>
                      {content}
                    </Link>
                  ) : (
                    <button type="button" onClick={read} className={row}>
                      {content}
                    </button>
                  )}
                  <Button
                    look="quiet"
                    size="icon"
                    aria-label="Remove notification"
                    className="mt-3 text-muted"
                    onClick={() => send({ path: `/notifications/${notice.id}`, method: "DELETE" })}
                  >
                    <X className="size-4" />
                  </Button>
                </li>
              )
            })}
          </ul>
        ) : (
          <Empty icon={Bell} title="Nothing yet">
            News about your reports and messages lands here.
          </Empty>
        )}
        <Pager meta={data?.meta} onPage={setPage} />
      </div>
      <Announce open={isAnnouncing} onClose={() => setIsAnnouncing(false)} />
    </>
  )
}

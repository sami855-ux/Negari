"use client"

import clsx from "clsx"
import { Bell, CircleCheck, CalendarClock, ClipboardList, type LucideIcon, Megaphone, MessageCircle, MessagesSquare, RotateCcw, Siren, Star, TriangleAlert, UserRoundCheck } from "lucide-react"
import Link from "next/link"
import { type ReactNode, useState } from "react"
import { Failed, Rows, TextLink } from "@/components/ui/bits"
import { Button } from "@/components/ui/button"
import { Popover } from "@/components/ui/menu"
import { ago } from "@/lib/format"
import { useList, useSend } from "@/lib/hooks"
import type { Notice } from "@/lib/types"
import { noticeLink } from "./live"

const ICONS: Record<string, LucideIcon> = {
  STATUS_UPDATED: CircleCheck,
  WORK_TO_COMPLETE: ClipboardList,
  ASSIGNED_TO_YOU: ClipboardList,
  ASSIGNED_WORKER: UserRoundCheck,
  REPORT_REOPENED: RotateCcw,
  FEEDBACK: Star,
  MESSAGE: MessageCircle,
  COMMENT: MessagesSquare,
  OVERDUE: TriangleAlert,
  SYSTEM_ALERT: Megaphone,
  DANGER: Siren,
  PLANNED_WORK: CalendarClock,
}

export const NoticeRow = ({ notice, onOpen, children }: { notice: Notice; onOpen?: () => void; children?: ReactNode }) => {
  const { send } = useSend({ refresh: ["/notifications"] })
  const Icon = ICONS[notice.type] ?? Bell
  const link = noticeLink(notice)
  const open = () => {
    if (!notice.isRead) send({ path: `/notifications/${notice.id}/read` })
    onOpen?.()
  }
  const row = "flex min-w-0 grow items-start gap-4 rounded-3xl p-3 text-left focus-visible:-outline-offset-2"
  const content = (
    <>
      <span className={clsx("grid size-11 shrink-0 place-items-center rounded-full", notice.isRead ? "bg-field text-muted" : "bg-role-soft text-role")}>
        <Icon className="size-5" aria-hidden />
      </span>
      <span className="min-w-0 grow">
        <span className="flex items-baseline justify-between gap-3">
          <span className={notice.isRead ? "font-medium" : "font-semibold"}>
            {notice.title}
            {!notice.isRead && <span className="ml-2 inline-block size-2 rounded-full bg-role align-middle" title="New" />}
          </span>
          <span className="shrink-0 text-sm text-muted">{ago(notice.createdAt)}</span>
        </span>
        <span className="mt-0.5 block text-[15px] leading-snug text-muted [overflow-wrap:anywhere]">{notice.message}</span>
      </span>
    </>
  )
  return (
    <li className="group relative flex items-start rounded-3xl transition-colors hover:bg-hover">
      {link ? (
        <Link href={link} onClick={open} className={row}>
          {content}
        </Link>
      ) : (
        <button type="button" onClick={open} className={row}>
          {content}
        </button>
      )}
      {children}
    </li>
  )
}

export const Bells = ({ unread }: { unread: number }) => {
  const [open, setOpen] = useState(false)
  const { data, error, refetch } = useList<Notice, { unread: number }>("/notifications?pageSize=8")
  const { send, isPending } = useSend({ refresh: ["/notifications"] })
  return (
    <Popover
      label="Latest notifications"
      open={open}
      onOpenChange={setOpen}
      trigger={
        <Button look="plain" size="icon" className="relative !size-11" aria-label={unread ? `Latest notifications, ${unread} new` : "Latest notifications"}>
          <Bell className="size-5" />
          {unread > 0 && (
            <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-danger px-1 text-xs tabular-nums text-white ring-2 ring-white">
              {unread > 99 ? "99+" : unread}
            </span>
          )}
        </Button>
      }
    >
      <div className="flex items-center justify-between px-5 pb-2 pt-4">
        <p className="text-lg font-semibold">Latest</p>
        {unread > 0 && (
          <Button look="quiet" size="sm" className="-mr-2 !text-role" busy={isPending} onClick={() => send({ path: "/notifications/read-all" })}>
            Mark all as read
          </Button>
        )}
      </div>
      <div className="min-h-0 grow overflow-y-auto px-2">
        {error ? (
          <Failed error={error} retry={refetch} />
        ) : !data ? (
          <div className="px-3">
            <Rows count={3} />
          </div>
        ) : data.data.length ? (
          <ul>
            {data.data.map((notice) => (
              <NoticeRow key={notice.id} notice={notice} onOpen={() => setOpen(false)} />
            ))}
          </ul>
        ) : (
          <p className="px-4 py-10 text-center text-muted">News about your reports and messages lands here.</p>
        )}
      </div>
      <p className="p-4 text-center" onClick={() => setOpen(false)}>
        <TextLink href="/notifications">See all</TextLink>
      </p>
    </Popover>
  )
}

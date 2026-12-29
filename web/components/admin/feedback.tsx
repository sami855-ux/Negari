"use client"

import { Star, Trash2 } from "lucide-react"
import Link from "next/link"
import { type FormEvent, useState } from "react"
import { Bars } from "@/components/charts/bars"
import { useMe } from "@/components/shell/live"
import { Avatar, Empty, Failed, PageHeader, Pager, Rows, Segments, Stars } from "@/components/ui/bits"
import { Button } from "@/components/ui/button"
import { Confirm } from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/field"
import { ago, count } from "@/lib/format"
import { useFilters, useList, useSend } from "@/lib/hooks"
import type { Feedback, PageMeta, Person } from "@/lib/types"

type Row = Feedback & {
  from: Person | null
  report: { id: string; code: string; title: string; assignedTo: Person | null; assignedToWorker: Person | null }
}
type Meta = PageMeta & { average: number | null; count: number; spread: Record<string, number> }

const Reply = ({ row }: { row: Row }) => {
  const me = useMe()
  const [open, setOpen] = useState(false)
  const { send, isPending, fields } = useSend({ done: "Reply sent", onDone: () => setOpen(false), refresh: ["/feedback"] })
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    send({ path: `/feedback/${row.id}/reply`, body: { reply: new FormData(event.currentTarget).get("reply") } })
  }
  if (row.reply && !open) {
    return (
      <p className="mt-3 rounded-lg bg-wash px-3.5 py-2.5 text-[15px] leading-relaxed">
        <span className="font-medium">Reply: </span>
        {row.reply}
      </p>
    )
  }
  if (!me.permissions.canRespondToFeedback) return null
  if (!open) {
    return (
      <Button look="plain" size="sm" className="mt-3" onClick={() => setOpen(true)}>
        Reply
      </Button>
    )
  }
  return (
    <form onSubmit={submit} className="mt-3 animate-fade space-y-2">
      <Textarea hideLabel label="Reply" name="reply" rows={2} required autoFocus error={fields.reply} />
      <div className="flex gap-2">
        <Button type="submit" size="sm" busy={isPending}>
          Send reply
        </Button>
        <Button look="quiet" size="sm" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </form>
  )
}

export const FeedbackList = () => {
  const me = useMe()
  const { get, set, page } = useFilters()
  const rating = get("rating")
  const [removing, setRemoving] = useState<string | null>(null)
  const { data, error, isPending, refetch } = useList<Row, Meta>(`/feedback?page=${page}${rating && `&rating=${rating}`}`)
  const remove = useSend({ done: "Feedback deleted", onDone: () => setRemoving(null), refresh: ["/feedback"] })
  return (
    <>
      <PageHeader title="Feedback" />
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <section className="card overflow-hidden">
          <div className="border-b border-line p-3">
            <Segments
              label="Rating"
              value={rating}
              onChange={(value) => set({ rating: value })}
              options={[{ value: "", label: "All" }, ...[5, 4, 3, 2, 1].map((stars) => ({ value: String(stars), label: count(stars, "star") }))]}
            />
          </div>
          {error ? (
            <Failed error={error} retry={refetch} />
          ) : isPending ? (
            <Rows />
          ) : data.data.length ? (
            <ul className="divide-y divide-line">
              {data.data.map((row) => (
                <li key={row.id} className="flex gap-4 p-5">
                  <Avatar person={row.from} />
                  <div className="min-w-0 grow">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="font-medium">{row.from?.username ?? "Anonymous"}</span>
                      <Stars value={row.rating} />
                      <span className="text-[13px] text-muted">{ago(row.createdAt)}</span>
                    </div>
                    {row.comment && <p className="mt-1.5 leading-relaxed [overflow-wrap:anywhere]">{row.comment}</p>}
                    <p className="mt-1.5 text-sm text-muted">
                      <Link href={`/reports/${row.report.id}`} className="font-medium text-role hover:underline">
                        {row.report.title}
                      </Link>
                      {row.report.assignedToWorker && `, fixed by ${row.report.assignedToWorker.username}`}
                    </p>
                    <Reply row={row} />
                  </div>
                  {me.permissions.canManageFeedback && (
                    <Button look="quiet" size="icon" aria-label="Delete feedback" className="text-muted" onClick={() => setRemoving(row.id)}>
                      <Trash2 className="size-4" />
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <Empty icon={Star} title="No feedback here">
              Residents rate the work when they confirm that it is fixed.
            </Empty>
          )}
          <Pager meta={data?.meta} onPage={(next) => set({ page: next })} />
        </section>
        {data && data.meta.count > 0 && (
          <section className="card p-5">
            <p className="text-[44px] font-semibold leading-none tracking-[-0.03em]">{data.meta.average!.toFixed(1)}</p>
            <div className="mb-6 mt-2 flex items-center gap-2 text-sm text-muted">
              <Stars value={data.meta.average!} />
              {count(data.meta.count, "rating")}
            </div>
            <Bars
              color="#e0a100"
              rows={[5, 4, 3, 2, 1].map((stars) => ({ key: String(stars), label: count(stars, "star"), value: data.meta.spread[stars] }))}
            />
          </section>
        )}
      </div>
      <Confirm
        open={Boolean(removing)}
        onClose={() => setRemoving(null)}
        onConfirm={() => remove.send({ path: `/feedback/${removing}`, method: "DELETE" })}
        busy={remove.isPending}
        title="Delete this feedback?"
        description="The rating no longer counts. This can't be undone."
        action="Delete"
      />
    </>
  )
}

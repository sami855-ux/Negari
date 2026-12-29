"use client"

import clsx from "clsx"
import { Lock, SendHorizontal } from "lucide-react"
import { type FormEvent, useState } from "react"
import { useMe } from "@/components/shell/live"
import { Avatar, Failed, Skeleton } from "@/components/ui/bits"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/field"
import { ROLES, ago } from "@/lib/format"
import { useGet, useSend } from "@/lib/hooks"
import type { Comment } from "@/lib/types"

export const Comments = ({ reportId }: { reportId: string }) => {
  const me = useMe()
  const path = `/reports/${reportId}/comments`
  const { data, error, refetch } = useGet<Comment[]>(path)
  const [body, setBody] = useState("")
  const [isInternal, setIsInternal] = useState(false)
  const { send, isPending, fields } = useSend({ onDone: () => setBody(""), refresh: [path] })
  const submit = (event?: FormEvent) => {
    event?.preventDefault()
    if (body.trim()) send({ path, body: { body, isInternal } })
  }
  return (
    <section>
      <h2 className="mb-5 text-[22px] font-semibold">Comments</h2>
      {error && <Failed error={error} retry={refetch} />}
      {!data && !error && <Skeleton className="h-16" />}
      <ul className="space-y-5">
        {data?.map((comment) => (
          <li key={comment.id} className="flex animate-fade gap-3.5">
            <Avatar person={comment.author} />
            <div className="min-w-0">
              <p className="mb-1.5 flex flex-wrap items-center gap-x-2 text-[15px]">
                <span className="font-semibold">{comment.author?.username ?? "The reporter"}</span>
                <span className="text-muted">
                  {comment.author && !comment.isReporter && `${ROLES[comment.author.role].name}, `}
                  {ago(comment.createdAt)}
                </span>
                {comment.isInternal && (
                  <span className="inline-flex items-center gap-1 text-sm font-medium text-warn">
                    <Lock className="size-3.5" />
                    Staff only
                  </span>
                )}
              </p>
              <p className={clsx("w-fit whitespace-pre-line rounded-3xl rounded-tl-lg px-4.5 py-3 leading-relaxed [overflow-wrap:anywhere]", comment.isInternal ? "bg-warn-soft" : "bg-field")}>
                {comment.body}
              </p>
            </div>
          </li>
        ))}
      </ul>
      {data?.length === 0 && <p className="text-muted">No comments yet.</p>}
      <form onSubmit={submit} className="mt-6">
        <div className="relative">
          <Textarea
            hideLabel
            label="Your comment"
            placeholder="Write a comment"
            rows={2}
            value={body}
            onChange={(event) => setBody(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) submit()
            }}
            error={fields.body}
            required
            className="!rounded-3xl !px-5 !py-4 !pr-16"
          />
          <Button type="submit" size="icon" busy={isPending} disabled={!body.trim()} aria-label="Send" className="!absolute right-3 top-3">
            {!isPending && <SendHorizontal className="size-4.5" />}
          </Button>
        </div>
        {me.role !== "CITIZEN" && (
          <label className="mt-2 flex w-fit cursor-pointer items-center gap-2.5 text-[15px]">
            <input type="checkbox" checked={isInternal} onChange={(event) => setIsInternal(event.target.checked)} className="size-4.5 accent-[var(--role)]" />
            Only staff can see this
          </label>
        )}
      </form>
    </section>
  )
}

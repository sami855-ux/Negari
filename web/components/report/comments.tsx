"use client"

import clsx from "clsx"
import { Lock } from "lucide-react"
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
  const submit = (event: FormEvent) => {
    event.preventDefault()
    send({ path, body: { body, isInternal } })
  }
  return (
    <section className="card p-5 sm:p-6">
      <h2 className="mb-5 text-lg font-semibold">Comments</h2>
      {error && <Failed error={error} retry={refetch} />}
      {!data && !error && <Skeleton className="h-16" />}
      <ul className="space-y-5">
        {data?.map((comment) => (
          <li key={comment.id} className="flex animate-fade gap-3">
            <Avatar person={comment.author} />
            <div className={clsx("min-w-0 grow", comment.isInternal && "rounded-lg bg-warn-soft px-3.5 py-2.5")}>
              <p className="text-sm">
                <span className="font-medium">{comment.author?.username ?? "The reporter"}</span>{" "}
                <span className="text-muted">
                  {comment.author && !comment.isReporter && `${ROLES[comment.author.role].name}, `}
                  {ago(comment.createdAt)}
                </span>
                {comment.isInternal && (
                  <span className="ml-2 inline-flex items-center gap-1 text-[13px] font-medium text-warn">
                    <Lock className="size-3" />
                    Staff only
                  </span>
                )}
              </p>
              <p className="mt-1 whitespace-pre-line text-[15px] leading-relaxed [overflow-wrap:anywhere]">{comment.body}</p>
            </div>
          </li>
        ))}
      </ul>
      {data?.length === 0 && <p className="text-[15px] text-muted">No comments yet.</p>}
      <form onSubmit={submit} className="mt-6 space-y-3 border-t border-line pt-5">
        <Textarea
          hideLabel
          label="Your comment"
          placeholder="Write a comment"
          rows={2}
          value={body}
          onChange={(event) => setBody(event.target.value)}
          error={fields.body}
          required
        />
        <div className="flex items-center justify-between gap-4">
          {me.role === "CITIZEN" ? (
            <span />
          ) : (
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input type="checkbox" checked={isInternal} onChange={(event) => setIsInternal(event.target.checked)} className="size-4 accent-[var(--role)]" />
              Staff only
            </label>
          )}
          <Button type="submit" busy={isPending} disabled={!body.trim()}>
            Send
          </Button>
        </div>
      </form>
    </section>
  )
}

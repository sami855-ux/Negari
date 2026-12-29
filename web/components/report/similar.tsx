"use client"

import { Combine } from "lucide-react"
import { toast } from "sonner"
import { Ring } from "@/components/ring"
import { Button } from "@/components/ui/button"
import { ago, distance } from "@/lib/format"
import { useSend } from "@/lib/hooks"
import type { Report } from "@/lib/types"

const REFRESH = ["/reports", "/stats"]

const Item = ({ report, other, onMoved }: { report: Report; other: Report; onMoved: (id: string) => void }) => {
  const undo = useSend({ done: "Taken apart again", refresh: REFRESH })
  const { send, isPending } = useSend<Report>({
    refresh: REFRESH,
    onDone: (main) => {
      const joinedId = main.id === report.id ? other.id : report.id
      toast.success(`One report now: ${main.code}`, {
        description: "Everyone who reported it gets the updates.",
        action: { label: "Undo", onClick: () => undo.send({ path: `/reports/${joinedId}/separate` }) },
      })
      if (main.id !== report.id) onMoved(main.id)
    },
  })
  return (
    <li className="flex items-center gap-3.5">
      <Ring report={other} className="size-13" />
      <span className="min-w-0 grow">
        <span className="block truncate font-semibold">{other.title}</span>
        <span className="block truncate text-[15px] text-muted">
          {distance(other.distance ?? 0)} away, {ago(other.createdAt)}
        </span>
      </span>
      <Button look="white" size="sm" busy={isPending} onClick={() => send({ path: `/reports/${report.id}/merge`, body: { reportId: other.id } })}>
        Join
      </Button>
    </li>
  )
}

/** Open reports close by. Joining them saves the office from doing the same work twice. */
export const Similar = ({ report, onMoved }: { report: Report; onMoved: (id: string) => void }) =>
  report.similar?.length ? (
    <section className="panel p-6">
      <h2 className="flex items-center gap-2.5 text-base font-semibold">
        <Combine className="size-5 text-role" aria-hidden />
        The same problem?
      </h2>
      <ul className="mt-4 space-y-4">
        {report.similar.map((other) => (
          <Item key={other.id} report={report} other={other} onMoved={onMoved} />
        ))}
      </ul>
    </section>
  ) : null

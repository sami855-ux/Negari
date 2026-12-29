"use client"

import { Siren } from "lucide-react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { ago } from "@/lib/format"
import { useGet, useSend } from "@/lib/hooks"
import type { Me } from "@/lib/types"

type Alert = { id: string; code: string; title: string; place: string | null; alertedAt: string; isRaised: boolean }

const Row = ({ alert }: { alert: Alert }) => {
  const { send, isPending } = useSend({ done: "You are on it", refresh: ["/reports", "/stats"] })
  return (
    <li className="flex animate-rise flex-wrap items-center gap-x-5 gap-y-4 rounded-[1.75rem] bg-danger p-4 text-white sm:pl-5 sm:pr-6">
      <span className="grid size-12 shrink-0 animate-[pulse_1.6s_ease-in-out_infinite] place-items-center rounded-full bg-white/18">
        <Siren className="size-6" aria-hidden />
      </span>
      <Link href={`/reports/${alert.id}`} className="min-w-0 grow basis-56 rounded-xl hover:underline focus-visible:outline-white">
        <span className="line-clamp-2 text-lg font-semibold leading-snug">{alert.title}</span>
        <span className="line-clamp-2 text-[15px] text-white/85">{[alert.isRaised ? "Nobody has answered yet" : "Someone could get hurt", alert.place, ago(alert.alertedAt)].filter(Boolean).join(", ")}</span>
      </Link>
      <Button look="white" className="!text-danger max-sm:w-full" busy={isPending} onClick={() => send({ path: `/reports/${alert.id}/answer-alert` })}>
        I&apos;m on it
      </Button>
    </li>
  )
}

/** Emergencies stay on top of every page until somebody takes them. */
export const Alerts = ({ me }: { me: Me }) => {
  const isAsked = me.role === "OFFICER" || me.role === "ADMIN"
  const { data } = useGet<Alert[]>(isAsked ? "/reports/alerts" : null, { refetchInterval: 60_000 })
  if (!data?.length) return null
  return (
    <ul className="mb-6 space-y-2" aria-label="Emergencies" aria-live="assertive">
      {data.map((alert) => (
        <Row key={alert.id} alert={alert} />
      ))}
    </ul>
  )
}

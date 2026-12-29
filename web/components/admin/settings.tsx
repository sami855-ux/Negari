"use client"

import { Check, CircleAlert, Download, Minus } from "lucide-react"
import { type FormEvent, type ReactNode, useState } from "react"
import { Failed, PageHeader, Skeleton } from "@/components/ui/bits"
import { Button, buttonStyle } from "@/components/ui/button"
import { Input, Switch } from "@/components/ui/field"
import { SEVERITIES, ago, duration } from "@/lib/format"
import { useGet, useSend } from "@/lib/hooks"
import type { Severity } from "@/lib/types"

type Settings = {
  slaHours: Record<Severity, number>
  reopenDays: number
  duplicateRadius: number
  allowAnonymous: boolean
  triageEnabled: boolean
  spamThreshold: number
}
type Health = {
  databaseMs: number
  databaseBytes: number
  uptimeSeconds: number
  memoryBytes: number
  node: string
  jobs: Record<string, { lastRun: string; ok: boolean; handled?: number }>
  services: { photos: string; email: boolean; ai: boolean; voiceNotes: boolean; google: boolean; telegram: boolean }
}

const LEVELS: Severity[] = ["CRITICAL", "HIGH", "MEDIUM", "LOW"]
const megabytes = (bytes: number) => `${Math.round(bytes / 1024 / 1024).toLocaleString("en")} MB`

const Part = ({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) => (
  <section className="grid grid-cols-1 gap-x-14 gap-y-5 py-9 first:pt-0 lg:grid-cols-[17rem_minmax(0,1fr)]">
    <div>
      <h2 className="text-[22px] font-semibold">{title}</h2>
      {hint && <p className="mt-1.5 text-[15px] leading-relaxed text-muted">{hint}</p>}
    </div>
    <div className="space-y-5">{children}</div>
  </section>
)

const SettingsForm = ({ settings }: { settings: Settings }) => {
  const [allowAnonymous, setAllowAnonymous] = useState(settings.allowAnonymous)
  const [triageEnabled, setTriageEnabled] = useState(settings.triageEnabled)
  const { send, isPending, fields } = useSend({ done: "Settings saved", refresh: ["/settings"] })
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    send({
      path: "/settings",
      method: "PATCH",
      body: {
        slaHours: Object.fromEntries(LEVELS.map((level) => [level, Number(form.get(level))])),
        reopenDays: Number(form.get("reopenDays")),
        duplicateRadius: Number(form.get("duplicateRadius")),
        allowAnonymous,
        triageEnabled,
      },
    })
  }
  return (
    <form onSubmit={submit}>
      <Part title="Time to fix" hint="Hours from the moment a report arrives. Officers and administrators hear about every report that runs late.">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {LEVELS.map((level) => (
            <Input key={level} label={SEVERITIES[level]} name={level} type="number" min={1} max={2160} defaultValue={settings.slaHours[level]} required error={fields[`slaHours.${level}`]} />
          ))}
        </div>
      </Part>
      <Part title="Reports">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input label="Days to reopen" name="reopenDays" type="number" min={1} max={90} defaultValue={settings.reopenDays} hint="After a report is marked as fixed" required error={fields.reopenDays} />
          <Input label="Duplicate distance in meters" name="duplicateRadius" type="number" min={10} max={1000} defaultValue={settings.duplicateRadius} hint="Residents see open reports this close" required error={fields.duplicateRadius} />
        </div>
        <Switch label="Anonymous reports" hint="Residents can hide their name from everyone" checked={allowAnonymous} onChange={setAllowAnonymous} />
        <Switch
          label="Sort new reports"
          hint="Suggests a category and severity, and points out advertising. Officers decide."
          checked={triageEnabled}
          onChange={setTriageEnabled}
        />
        <Button type="submit" busy={isPending}>
          Save settings
        </Button>
      </Part>
    </form>
  )
}

const State = ({ on, label, note }: { on: boolean | "bad"; label: string; note: string }) => {
  const Icon = on === "bad" ? CircleAlert : on ? Check : Minus
  return (
    <li className="flex items-center gap-4 py-3">
      <Icon className={`size-5 shrink-0 ${on === "bad" ? "text-danger" : on ? "text-citizen" : "text-faint"}`} aria-hidden />
      <span className="grow font-medium">{label}</span>
      <span className="text-right text-[15px] text-muted">{note}</span>
    </li>
  )
}

const SystemHealth = () => {
  const { data, error, refetch } = useGet<Health>("/system/health", { refetchInterval: 30_000 })
  if (error) return <Failed error={error} retry={refetch} />
  if (!data) return <Skeleton className="h-60" />
  const { services, jobs } = data
  const ready = (on: boolean) => (on ? "Ready" : "Not set up")
  const job = (name: string) => jobs[name] && { on: jobs[name].ok ? true : ("bad" as const), note: jobs[name].ok ? `Ran ${ago(jobs[name].lastRun)}` : `Failed ${ago(jobs[name].lastRun)}` }
  const late = job("escalateOverdue")
  return (
    <ul className="panel px-6 py-3">
      <State on label="Database" note={`Answers in ${data.databaseMs} ms, ${megabytes(data.databaseBytes)}`} />
      <State on label="Server" note={`Up for ${duration(data.uptimeSeconds / 3600).toLowerCase()}, ${megabytes(data.memoryBytes)} memory, Node ${data.node}`} />
      {late && <State on={late.on} label="Watching for late reports" note={late.note} />}
      <State on label="Photos and videos" note={services.photos === "cloudinary" ? "Stored on Cloudinary" : "Stored on this server"} />
      <State on={services.email} label="Email" note={ready(services.email)} />
      <State on={services.ai} label="AI sorting" note={services.ai ? "Ready" : "Using word rules"} />
      <State on={services.voiceNotes} label="Voice notes" note={ready(services.voiceNotes)} />
      <State on={services.google} label="Google sign in" note={ready(services.google)} />
      <State on={services.telegram} label="Telegram sign in" note={ready(services.telegram)} />
    </ul>
  )
}

export const SettingsPage = () => {
  const { data, error, refetch } = useGet<Settings>("/settings")
  return (
    <>
      <PageHeader title="Settings" />
      <div className="max-w-5xl">
        {error ? <Failed error={error} retry={refetch} /> : data ? <SettingsForm settings={data} /> : <Skeleton className="h-96" />}
        <div>
          <Part title="System" hint="Read live from the server.">
            <SystemHealth />
          </Part>
          <Part title="Your data" hint={`One file with every report, person, region and setting. Passwords and the names behind anonymous reports are left out.`}>
            <a href="/api/system/export.json" download className={buttonStyle({ look: "plain" })}>
              <Download className="size-4.5" />
              Download all data
            </a>
            <p className="text-[15px] text-muted">For a full backup, use your database provider&apos;s snapshots as well.</p>
          </Part>
        </div>
      </div>
    </>
  )
}

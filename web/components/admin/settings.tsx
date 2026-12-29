"use client"

import { Check, CircleAlert, Download, Minus } from "lucide-react"
import { type FormEvent, type ReactNode, useState } from "react"
import type { EmergencyNumber } from "@/components/report/emergency"
import { Failed, PageHeader, Skeleton } from "@/components/ui/bits"
import { Button, buttonStyle } from "@/components/ui/button"
import { Input, Select, Switch } from "@/components/ui/field"
import { SEVERITIES, ago, duration } from "@/lib/format"
import { useGet, useSend } from "@/lib/hooks"
import type { Severity } from "@/lib/types"
import { EmergencyNumbers } from "./emergency-numbers"

type Settings = {
  slaHours: Record<Severity, number>
  reopenDays: number
  duplicateRadius: number
  allowAnonymous: boolean
  triageEnabled: boolean
  spamThreshold: number
  passOnHours: number
  alertMinutes: number
  emergencyNumbers: EmergencyNumber[]
  proofRadius: number
  requireProofPlace: boolean
  budgetStart: { month: number; day: number }
}
type Health = {
  databaseMs: number
  databaseBytes: number
  uptimeSeconds: number
  memoryBytes: number
  node: string
  jobs: Record<string, { lastRun: string; ok: boolean; handled?: number }>
  services: { photos: string; email: boolean; ai: boolean; voiceNotes: boolean; google: boolean; telegram: boolean | string; sms: string | false }
}

const LEVELS: Severity[] = ["CRITICAL", "HIGH", "MEDIUM", "LOW"]
const MONTHS = Array.from({ length: 12 }, (_, index) => new Intl.DateTimeFormat("en", { month: "long" }).format(new Date(2026, index, 15)))
const SMS_NAMES: Record<string, string> = { afromessage: "AfroMessage", africastalking: "Africa's Talking", twilio: "Twilio" }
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
  const [requireProofPlace, setRequireProofPlace] = useState(settings.requireProofPlace)
  const [emergencyNumbers, setEmergencyNumbers] = useState(settings.emergencyNumbers)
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
        passOnHours: Number(form.get("passOnHours")),
        alertMinutes: Number(form.get("alertMinutes")),
        proofRadius: Number(form.get("proofRadius")),
        budgetStart: { month: Number(form.get("month")), day: Number(form.get("day")) },
        emergencyNumbers,
        requireProofPlace,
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
        <Input
          label="Pass on after hours"
          name="passOnHours"
          type="number"
          min={1}
          max={720}
          defaultValue={settings.passOnHours}
          hint="A new report nobody opened by then goes to a deputy or colleague, and after that to the administrators."
          required
          error={fields.passOnHours}
        />
      </Part>
      <Part title="Emergencies" hint="When a resident says that someone could get hurt, whoever is on call hears about it at once.">
        <Input
          label="Minutes to answer"
          name="alertMinutes"
          type="number"
          min={1}
          max={240}
          defaultValue={settings.alertMinutes}
          hint="After that, every officer of the area and the administrators are alerted too."
          required
          error={fields.alertMinutes}
        />
        <fieldset>
          <legend className="mb-2 text-[15px] font-medium">Numbers residents see</legend>
          <EmergencyNumbers value={emergencyNumbers} onChange={setEmergencyNumbers} fields={fields} />
        </fieldset>
      </Part>
      <Part title="Proof of the work" hint="Photos of finished work are compared with the place and the start of the work.">
        <Input label="Counts as at the place, in meters" name="proofRadius" type="number" min={20} max={5000} defaultValue={settings.proofRadius} required error={fields.proofRadius} />
        <Switch label="Workers must share where they are" hint="Without a location they can't mark work as fixed" checked={requireProofPlace} onChange={setRequireProofPlace} />
      </Part>
      <Part title="Budget year" hint="Costs are compared with the budget of each region from this day on.">
        <div className="grid max-w-md grid-cols-[1.6fr_1fr] gap-4">
          <Select label="Starts in" name="month" defaultValue={settings.budgetStart.month}>
            {MONTHS.map((name, index) => (
              <option key={name} value={index + 1}>
                {name}
              </option>
            ))}
          </Select>
          <Input label="On day" name="day" type="number" min={1} max={28} defaultValue={settings.budgetStart.day} required error={fields["budgetStart.day"]} />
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
      </Part>
      <div className="sticky bottom-4 z-10 flex justify-end pb-4 max-lg:bottom-28">
        <Button type="submit" size="lg" busy={isPending} className="shadow-float">
          Save settings
        </Button>
      </div>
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
      <State on={Boolean(services.sms)} label="SMS" note={services.sms ? `Through ${SMS_NAMES[services.sms]}` : "Not set up"} />
      <State on={Boolean(services.telegram)} label="Telegram" note={typeof services.telegram === "string" ? `Takes reports as @${services.telegram}` : ready(services.telegram)} />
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

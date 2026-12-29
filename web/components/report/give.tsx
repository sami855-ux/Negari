"use client"

import { Building2, Copy, UsersRound } from "lucide-react"
import { type ReactNode, useState } from "react"
import { toast } from "sonner"
import { Done } from "@/components/done"
import { Avatar, Switcher } from "@/components/ui/bits"
import { Button } from "@/components/ui/button"
import { Dialog, DialogActions } from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/field"
import { count, dayOf } from "@/lib/format"
import { useGet, useSend } from "@/lib/hooks"
import type { Person, Report, Team } from "@/lib/types"

type Tab = "worker" | "officer" | "team"
type Away = { until: string | null } | null
type WorkerOption = Person & { region: string | null; team: string | null; isNearby: boolean; openTasks: number; away: Away }
type OfficerOption = Person & { region: string | null; team: string | null; openReports: number; away: Away }

const TABS: Record<Tab, { label: string; note: string; done: string }> = {
  worker: { label: "Worker", note: "Note for the worker (optional)", done: "Worker chosen" },
  officer: { label: "Officer", note: "Note for the officer (optional)", done: "Passed on" },
  team: { label: "Team or partner", note: "Note for them (optional)", done: "Passed on" },
}

const awayNote = ({ until }: NonNullable<Away>) => (until ? `Away until ${dayOf(until)}` : "Away")

type ChoiceProps = { mark: ReactNode; title: string; note: string; checked: boolean; onChange: () => void; disabled?: boolean }

export const Choice = ({ mark, title, note, checked, onChange, disabled }: ChoiceProps) => (
  <label className="flex cursor-pointer items-center gap-3.5 rounded-3xl p-3 transition-colors hover:bg-fill has-checked:bg-role-soft has-disabled:cursor-default has-disabled:opacity-50 has-disabled:hover:bg-transparent has-focus-visible:outline-2 has-focus-visible:outline-role">
    <input type="radio" name="choice" checked={checked} onChange={onChange} disabled={disabled} className="sr-only" />
    {mark}
    <span className="min-w-0 grow">
      <span className="block truncate font-semibold leading-tight">{title}</span>
      <span className="block text-[15px] text-muted">{note}</span>
    </span>
    {checked && <Done className="size-7 text-role" />}
  </label>
)

const Sent = ({ name, link, onClose }: { name: string; link: string; onClose: () => void }) => {
  const copy = () =>
    navigator.clipboard
      .writeText(link)
      .then(() => toast.success("Link copied"))
      .catch(() => toast.error("The link couldn't be copied"))
  return (
    <div className="flex animate-rise flex-col items-center text-center">
      <Done className="size-20 text-role" />
      <p className="mt-5 text-[22px] font-semibold">Sent to {name}</p>
      <p className="mt-1.5 max-w-sm leading-relaxed text-muted">They answer through a private link that only opens this report. You can pass it on yourself too.</p>
      <div className="mt-6 flex w-full items-center gap-2 rounded-full bg-fill py-1.5 pl-5 pr-1.5">
        <span className="min-w-0 grow truncate text-left text-[15px] text-muted">{link}</span>
        <Button size="sm" onClick={copy}>
          <Copy className="size-4" />
          Copy
        </Button>
      </div>
      <Button look="plain" className="mt-6 w-full" onClick={onClose}>
        Close
      </Button>
    </div>
  )
}

const GiveForm = ({ report, first, onClose, onSent }: { report: Report; first: Tab; onClose: () => void; onSent: (name: string, link: string) => void }) => {
  const can = (action: "assign" | "reassign") => report.actions?.includes(action)
  const tabs = (Object.keys(TABS) as Tab[]).filter((tab) => can(tab === "worker" ? "assign" : "reassign"))
  const [tab, setTab] = useState<Tab>(tabs.includes(first) ? first : tabs[0])
  const [id, setId] = useState("")
  const [note, setNote] = useState("")
  const workers = useGet<WorkerOption[]>(tab === "worker" ? "/users/workers" : null)
  const officers = useGet<OfficerOption[]>(tab === "officer" ? "/users/officers" : null)
  const teams = useGet<Team[]>(tab === "team" ? "/teams" : null)
  const { send, isPending } = useSend<Report>({
    refresh: ["/reports", "/stats", "/teams"],
    onDone: ({ partnerLink, partner }) => {
      if (partnerLink) return onSent(partner?.name ?? "the partner", partnerLink)
      toast.success(TABS[tab].done)
      onClose()
    },
  })
  const pick = (next: Tab) => {
    setTab(next)
    setId("")
  }
  const row = (key: string) => ({ checked: id === key, onChange: () => setId(key) })
  const nobody = {
    worker: workers.data?.length === 0 && "There are no workers yet. An administrator can invite them under People.",
    officer: officers.data?.length === 0 && "There are no other officers yet.",
    team: teams.data?.length === 0 && "There are no teams yet. An administrator can add them under Setup.",
  }[tab]
  return (
    <form
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault()
        const body = { [tab === "worker" ? "workerId" : tab === "officer" ? "officerId" : "teamId"]: id, note: note || undefined }
        send({ path: `/reports/${report.id}/${tab === "worker" ? "assign" : "reassign"}`, body })
      }}
    >
      {tabs.length > 1 && <Switcher label="To whom" value={tab} onChange={pick} options={tabs.map((value) => ({ value, label: TABS[value].label }))} />}
      <fieldset className="-mx-3 h-72 space-y-1 overflow-y-auto p-0.5">
        <legend className="sr-only">{TABS[tab].label}</legend>
        {tab === "worker" &&
          workers.data?.map((worker) => (
            <Choice
              key={worker.id}
              mark={<Avatar person={worker} />}
              title={worker.username}
              note={worker.away ? awayNote(worker.away) : [worker.region, worker.openTasks ? count(worker.openTasks, "open task") : "Free now"].filter(Boolean).join(", ")}
              {...row(worker.id)}
            />
          ))}
        {tab === "officer" &&
          officers.data?.map((officer) => (
            <Choice
              key={officer.id}
              mark={<Avatar person={officer} />}
              title={officer.username}
              note={officer.id === report.officer?.id ? "Has it now" : officer.away ? awayNote(officer.away) : [officer.team ?? officer.region, count(officer.openReports, "open report")].filter(Boolean).join(", ")}
              disabled={officer.id === report.officer?.id}
              {...row(officer.id)}
            />
          ))}
        {tab === "team" &&
          teams.data?.map((team) => {
            const Icon = team.kind === "PARTNER" ? Building2 : UsersRound
            return (
              <Choice
                key={team.id}
                mark={
                  <span className="grid size-11 shrink-0 place-items-center rounded-full bg-role-soft text-role-deep">
                    <Icon className="size-5" />
                  </span>
                }
                title={team.name}
                note={team.kind === "PARTNER" ? "Partner, answers through a link" : [count(team.members.length, "person", "people"), count(team.openReports, "open report")].join(", ")}
                {...row(team.id)}
              />
            )
          })}
        {nobody && <p className="px-3 text-muted">{nobody}</p>}
      </fieldset>
      <Textarea label={TABS[tab].note} value={note} onChange={(event) => setNote(event.target.value)} rows={2} maxLength={1000} />
      <DialogActions onClose={onClose}>
        <Button type="submit" busy={isPending} disabled={!id}>
          Give it to them
        </Button>
      </DialogActions>
    </form>
  )
}

/** One dialog for every way a report moves on: to a worker, a colleague, a team or a partner outside. */
export const GiveDialog = ({ report, first = "worker", open, onClose }: { report: Report; first?: Tab; open: boolean; onClose: () => void }) => {
  const [sent, setSent] = useState<{ name: string; link: string } | null>(null)
  const close = () => {
    setSent(null)
    onClose()
  }
  return (
    <Dialog open={open} onClose={close} title={sent ? "" : "Who takes care of it?"} isBare={Boolean(sent)}>
      {sent ? <Sent {...sent} onClose={close} /> : open && <GiveForm report={report} first={first} onClose={close} onSent={(name, link) => setSent({ name, link })} />}
    </Dialog>
  )
}

"use client"

import { Building2, Mail, Pencil, Phone, Plus, Trash2, UsersRound } from "lucide-react"
import Link from "next/link"
import { type FormEvent, useState } from "react"
import { CategoryMark } from "@/components/report/category-mark"
import { Avatar, Empty, Failed, PageHeader, Rows, Switcher } from "@/components/ui/bits"
import { Button } from "@/components/ui/button"
import { Confirm, Dialog, DialogActions } from "@/components/ui/dialog"
import { Input, Picks, Select } from "@/components/ui/field"
import { count } from "@/lib/format"
import { useGet, useList, useSend } from "@/lib/hooks"
import type { Category, Team, TeamKind, User } from "@/lib/types"

const TeamForm = ({ team, onClose }: { team: Team | null; onClose: () => void }) => {
  const [kind, setKind] = useState<TeamKind>(team?.kind ?? "INTERNAL")
  const [memberIds, setMemberIds] = useState(team?.members.map(({ id }) => id) ?? [])
  const [categoryIds, setCategoryIds] = useState(team?.categories.map(({ id }) => id) ?? [])
  const isPartner = kind === "PARTNER"
  const officers = useList<User>("/users?role=OFFICER&status=active&pageSize=100")
  const workers = useList<User>("/users?role=WORKER&status=active&pageSize=100")
  const categories = useGet<Category[]>("/categories")
  const { send, isPending, fields } = useSend({ done: team ? "Team saved" : "Team added", onDone: onClose, refresh: ["/teams", "/categories", "/users"] })
  const people = officers.data && workers.data ? [...officers.data.data, ...workers.data.data] : undefined
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const { name, email, phone, leadId } = Object.fromEntries(new FormData(event.currentTarget))
    const body = { name, categoryIds, ...(isPartner ? { email, phone } : { memberIds, leadId: leadId || null }) }
    send(team ? { path: `/teams/${team.id}`, method: "PATCH", body } : { path: "/teams", body: { ...body, kind } })
  }
  return (
    <form onSubmit={submit} className="space-y-6">
      {!team && (
        <Switcher
          label="Kind"
          value={kind}
          onChange={setKind}
          options={[
            { value: "INTERNAL", label: "Our own team", icon: UsersRound },
            { value: "PARTNER", label: "Partner outside", icon: Building2 },
          ]}
        />
      )}
      <Input label="Name" name="name" defaultValue={team?.name} placeholder={isPartner ? "Water utility" : "Road crew"} minLength={2} maxLength={80} required error={fields.name} />
      {isPartner && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input label="Email" name="email" type="email" defaultValue={team?.email ?? ""} error={fields.email} hint="They need no account. Each report comes as a private link." />
          <Input label="Phone number" name="phone" type="tel" defaultValue={team?.phone ?? ""} error={fields.phone} />
        </div>
      )}
      <Picks label="Takes care of" options={categories.data} value={categoryIds} onChange={setCategoryIds} empty="No categories yet." hint={isPartner ? "Officers see this partner as the right one for these." : "New reports of these kinds go straight to this team."}>
        {(category) => (
          <>
            <CategoryMark category={category} className="!size-8 !bg-transparent" />
            {category.name}
            {category.team && category.team.id !== team?.id && <span className="text-sm font-normal opacity-70">{category.team.name}</span>}
          </>
        )}
      </Picks>
      {!isPartner && (
        <>
          <Picks label="People" options={people} value={memberIds} onChange={setMemberIds} empty="Invite officers and workers under People first.">
            {(person) => (
              <>
                <Avatar person={person} size="sm" />
                {person.username}
              </>
            )}
          </Picks>
          <Select key={`${people?.length}`} label="Who leads it" name="leadId" defaultValue={team?.lead?.id ?? ""} error={fields.leadId}>
            <option value="">Nobody in particular</option>
            {people
              ?.filter(({ id }) => memberIds.includes(id))
              .map(({ id, username }) => (
                <option key={id} value={id}>
                  {username}
                </option>
              ))}
          </Select>
        </>
      )}
      <DialogActions onClose={onClose}>
        <Button type="submit" busy={isPending}>
          {team ? "Save" : "Add team"}
        </Button>
      </DialogActions>
    </form>
  )
}

const Card = ({ team, onEdit, onRemove }: { team: Team; onEdit: () => void; onRemove: () => void }) => {
  const isPartner = team.kind === "PARTNER"
  const Icon = isPartner ? Building2 : UsersRound
  return (
    <li className="panel flex flex-col p-6">
      <div className="flex items-start justify-between gap-3">
        <span className="grid size-14 place-items-center rounded-full bg-white">
          <Icon className="size-6 text-role" aria-hidden />
        </span>
        <div className="-mr-2 flex">
          <Button look="quiet" size="icon" aria-label={`Edit ${team.name}`} onClick={onEdit}>
            <Pencil className="size-4.5" />
          </Button>
          <Button look="quiet" size="icon" aria-label={`Remove ${team.name}`} onClick={onRemove}>
            <Trash2 className="size-4.5" />
          </Button>
        </div>
      </div>
      <h2 className="mt-5 text-lg font-semibold">{team.name}</h2>
      <p className="mt-0.5 text-[15px] text-muted">
        {isPartner ? "Partner, " : ""}
        <Link href={`/reports?teamId=${team.id}`} className="hover:underline">
          {count(team.openReports, "open report")}
        </Link>
      </p>
      {team.categories.length > 0 && (
        <ul className="mt-5 flex flex-wrap gap-1.5">
          {team.categories.map((category) => (
            <li key={category.id} className="flex items-center gap-1 rounded-full bg-white py-0.5 pl-0.5 pr-3.5 text-[15px] font-medium">
              <CategoryMark category={category} className="!size-8 !bg-transparent" />
              {category.name}
            </li>
          ))}
        </ul>
      )}
      <div className="mt-auto pt-5 text-[15px]">
        {isPartner ? (
          <div className="space-y-1.5 text-muted">
            {team.email && (
              <p className="flex items-center gap-2.5">
                <Mail className="size-4.5 shrink-0" aria-hidden />
                <span className="truncate">{team.email}</span>
              </p>
            )}
            {team.phone && (
              <p className="flex items-center gap-2.5">
                <Phone className="size-4.5 shrink-0" aria-hidden />
                {team.phone}
              </p>
            )}
          </div>
        ) : (
          <p className="flex items-center gap-3">
            <span className="flex -space-x-2">
              {team.members.slice(0, 5).map((member) => (
                <span key={member.id} className="rounded-full ring-2 ring-fill" title={member.username}>
                  <Avatar person={member} size="sm" />
                </span>
              ))}
            </span>
            <span className="min-w-0 truncate text-muted">{team.members.length ? (team.lead ? `Led by ${team.lead.username}` : count(team.members.length, "person", "people")) : "Nobody yet"}</span>
          </p>
        )}
      </div>
    </li>
  )
}

export const Teams = () => {
  const { data, error, refetch } = useGet<Team[]>("/teams")
  const [editing, setEditing] = useState<Team | "new" | null>(null)
  const [removing, setRemoving] = useState<Team | null>(null)
  const remove = useSend({ done: "Team removed", onDone: () => setRemoving(null), refresh: ["/teams", "/categories"] })
  return (
    <>
      <PageHeader title="Teams">
        <Button onClick={() => setEditing("new")}>
          <Plus className="size-4.5" />
          Add team
        </Button>
      </PageHeader>
      {error ? (
        <Failed error={error} retry={refetch} />
      ) : !data ? (
        <Rows />
      ) : data.length ? (
        <ul className="stagger grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {data.map((team) => (
            <Card key={team.id} team={team} onEdit={() => setEditing(team)} onRemove={() => setRemoving(team)} />
          ))}
        </ul>
      ) : (
        <Empty icon={UsersRound} title="No teams yet">
          A road crew, or the water utility as a partner. Each kind of problem then goes to the people who can fix it.
        </Empty>
      )}
      <Dialog open={Boolean(editing)} onClose={() => setEditing(null)} title={editing === "new" ? "Add a team" : "Edit team"} wide>
        {editing && <TeamForm team={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
      </Dialog>
      <Confirm
        open={Boolean(removing)}
        onClose={() => setRemoving(null)}
        onConfirm={() => remove.send({ path: `/teams/${removing!.id}`, method: "DELETE" })}
        busy={remove.isPending}
        title={`Remove ${removing?.name}?`}
        description="Its people and reports stay. New reports go by area again."
        action="Remove"
      />
    </>
  )
}

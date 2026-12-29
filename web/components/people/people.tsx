"use client"

import { UserPlus, Users } from "lucide-react"
import Link from "next/link"
import { type FormEvent, useState } from "react"
import { useMe } from "@/components/shell/live"
import { Avatar, Empty, Failed, PageHeader, Pager, RoleTag, Rows, Segments } from "@/components/ui/bits"
import { Button } from "@/components/ui/button"
import { Dialog } from "@/components/ui/dialog"
import { Input, SearchInput, Select } from "@/components/ui/field"
import { query } from "@/lib/api"
import { ago, count, date } from "@/lib/format"
import { useFilters, useGet, useList, useSend } from "@/lib/hooks"
import type { PageMeta, Region, Role, User } from "@/lib/types"

export const workOf = ({ role, _count }: User) => {
  if (role === "CITIZEN") return count(_count.reportsSubmitted, "report")
  if (role === "WORKER") return count(_count.reportsAssignedToWorker, "task")
  if (role === "OFFICER") return `${count(_count.reportsAssignedToMe, "report")} handled`
  return ""
}

const Invite = ({ open, onClose }: { open: boolean; onClose: () => void }) => {
  const [role, setRole] = useState<Role>("OFFICER")
  const regions = useGet<Region[]>(open ? "/regions" : null)
  const { send, isPending, fields } = useSend({ done: "Invitation sent", onDone: onClose, refresh: ["/users", "/regions"] })
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const { username, email, regionId } = Object.fromEntries(new FormData(event.currentTarget))
    send({ path: "/users/invite", body: { username, email, role, regionId: regionId || null } })
  }
  return (
    <Dialog open={open} onClose={onClose} title="Invite someone" description="They get an email with a link to set their own password.">
      <form onSubmit={submit} className="space-y-4">
        <Input label="Name" name="username" required error={fields.username} />
        <Input label="Email" name="email" type="email" required error={fields.email} />
        <Select label="Role" value={role} onChange={(event) => setRole(event.target.value as Role)}>
          <option value="OFFICER">Officer: reviews reports and assigns work</option>
          <option value="WORKER">Worker: fixes problems on site</option>
          <option value="ADMIN">Administrator: runs everything</option>
        </Select>
        {(role === "OFFICER" || role === "WORKER") && (
          <Select label="Region" name="regionId" defaultValue="" hint={role === "OFFICER" ? "New reports from this area go to them." : undefined}>
            <option value="">No region yet</option>
            {regions.data?.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </Select>
        )}
        <div className="flex justify-end gap-2 pt-1">
          <Button look="plain" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" busy={isPending}>
            Send invitation
          </Button>
        </div>
      </form>
    </Dialog>
  )
}

const ROLE_VIEWS: { value: string; label: string }[] = [
  { value: "", label: "Everyone" },
  { value: "CITIZEN", label: "Residents" },
  { value: "WORKER", label: "Workers" },
  { value: "OFFICER", label: "Officers" },
  { value: "ADMIN", label: "Administrators" },
]

export const People = () => {
  const me = useMe()
  const { get, set, page } = useFilters()
  const [isInviting, setIsInviting] = useState(false)
  const filters = { role: get("role"), status: get("status"), q: get("q") }
  const { data, error, isPending, refetch } = useList<User, PageMeta & { roles: Partial<Record<Role, number>> }>(`/users${query({ ...filters, page })}`)
  const roles = data?.meta.roles
  const views = ROLE_VIEWS.map((view) => ({
    ...view,
    count: roles && (view.value ? (roles[view.value as Role] ?? 0) : Object.values(roles).reduce((sum, value) => sum + value, 0)),
  }))
  return (
    <>
      <PageHeader title="People">
        {me.permissions.canAssignUserRoles && (
          <Button onClick={() => setIsInviting(true)}>
            <UserPlus className="size-4" />
            Invite
          </Button>
        )}
      </PageHeader>
      <div className="card overflow-hidden">
        <div className="space-y-3 border-b border-line p-3">
          <Segments label="Role" value={filters.role} onChange={(role) => set({ role })} options={views} />
          <div className="flex gap-2">
            <SearchInput value={filters.q} onChange={(q) => set({ q })} placeholder="Name or email" className="grow" />
            <Select hideLabel label="Status" value={filters.status} onChange={(event) => set({ status: event.target.value })} className="!h-10 !w-auto text-sm">
              <option value="">Active and paused</option>
              <option value="active">Active</option>
              <option value="paused">Paused</option>
            </Select>
          </div>
        </div>
        {error ? (
          <Failed error={error} retry={refetch} />
        ) : isPending ? (
          <Rows />
        ) : data.data.length ? (
          <ul className="divide-y divide-line">
            {data.data.map((user) => (
              <li key={user.id}>
                <Link
                  href={`/people/${user.id}`}
                  className="group grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 px-4 py-3 transition-colors hover:bg-[#fafbfb] focus-visible:-outline-offset-2 md:grid-cols-[auto_minmax(0,1.4fr)_9rem_minmax(0,1fr)_8rem]"
                >
                  <Avatar person={user} online={user.isOnline} />
                  <span className="min-w-0">
                    <span className="block truncate font-medium group-hover:text-role">
                      {user.username}
                      {user.id === me.id && <span className="font-normal text-muted"> (you)</span>}
                    </span>
                    <span className="block truncate text-[13px] text-muted">{user.email ?? "Signs in with Telegram"}</span>
                  </span>
                  <span>
                    {user.isActive ? <RoleTag role={user.role} /> : <span className="rounded-md bg-danger-soft px-2 py-0.5 text-[13px] font-medium text-danger">Paused</span>}
                  </span>
                  <span className="hidden truncate text-sm text-muted md:block">{[user.region?.name, workOf(user)].filter(Boolean).join(", ")}</span>
                  <span className="hidden text-right text-[13px] text-muted md:block">{user.lastSeen ? ago(user.lastSeen) : `Since ${date(user.createdAt)}`}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <Empty icon={Users} title="Nobody matches">
            Try another name or remove a filter.
          </Empty>
        )}
        <Pager meta={data?.meta} onPage={(next) => set({ page: next })} />
      </div>
      <Invite open={isInviting} onClose={() => setIsInviting(false)} />
    </>
  )
}

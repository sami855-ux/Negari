"use client"

import { MessageSquare, Pause, Play, UserX } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { Bars } from "@/components/charts/bars"
import { useMe } from "@/components/shell/live"
import { Avatar, BackLink, Empty, Failed, RoleTag, Section, Skeleton, Stars, StatusTag } from "@/components/ui/bits"
import { Button, LinkButton } from "@/components/ui/button"
import { Confirm } from "@/components/ui/dialog"
import { Input, Select } from "@/components/ui/field"
import { ApiError } from "@/lib/api"
import { ROLES, STATUSES, ago, contactOf, count, date, dayOf, isAwayNow } from "@/lib/format"
import { useGet, useSend } from "@/lib/hooks"
import type { Region, Report, Role, Status, Team, User } from "@/lib/types"

type Detail = User & {
  statuses: Partial<Record<Status, number>>
  rating: { average: number; count: number } | null
  reports: Pick<Report, "id" | "code" | "title" | "status" | "createdAt">[]
}

export const PersonDetail = ({ id }: { id: string }) => {
  const me = useMe()
  const router = useRouter()
  const { data: user, error, refetch } = useGet<Detail>(`/users/${id}`)
  const regions = useGet<Region[]>(me.permissions.canViewReports ? "/regions" : null)
  const teams = useGet<Team[]>(me.permissions.canEditUsers ? "/teams" : null)
  const [asking, setAsking] = useState<"pause" | "remove" | null>(null)
  const save = useSend({ done: "Saved", onDone: () => setAsking(null), refresh: ["/users", "/regions", "/teams"] })
  const remove = useSend({ done: "Account closed", onDone: () => router.replace("/people"), refresh: ["/users?"] })

  if (error instanceof ApiError && [404, 422].includes(error.status)) return <Empty icon={UserX} title="This person isn't here">The account was closed, or the link is wrong.</Empty>
  if (error) return <Failed error={error} retry={refetch} />
  if (!user) return <Skeleton className="h-96" />

  const isMe = user.id === me.id
  const can = me.permissions
  const patch = (body: object) => save.send({ path: `/users/${id}`, method: "PATCH", body })
  const statuses = Object.entries(user.statuses) as [Status, number][]

  return (
    <div className="animate-fade">
      <BackLink href="/people">People</BackLink>
      <header className="mb-10 flex flex-wrap items-center gap-x-7 gap-y-5">
        <Avatar person={user} size="xl" online={user.isOnline} />
        <div className="min-w-0 grow">
          <h1 className="display text-[clamp(1.9rem,3.4vw,2.6rem)]">{user.username}</h1>
          <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[15px] text-muted">
            <RoleTag role={user.role} />
            <span>{contactOf(user)}</span>
            <span>Joined {date(user.createdAt)}</span>
            {user.rating && (
              <span className="flex items-center gap-2">
                <Stars value={user.rating.average} />
                {user.rating.average.toFixed(1)} from {count(user.rating.count, "rating")}
              </span>
            )}
            {!user.isActive && <span className="font-semibold text-danger">Paused</span>}
            {isAwayNow(user) && (
              <span className="font-semibold text-warn">
                Away{user.awayUntil && ` until ${dayOf(user.awayUntil)}`}
                {user.deputy && `, ${user.deputy.username} stands in`}
              </span>
            )}
          </p>
        </div>
        {!isMe && user.isActive && (
          <LinkButton look="plain" href={`/messages?with=${user.id}`}>
            <MessageSquare className="size-4.5" />
            Message
          </LinkButton>
        )}
      </header>
      <div className="grid grid-cols-1 items-start gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <Section title={user.role === "CITIZEN" ? "Reports sent with their name" : "Latest work"} className="min-w-0">
          {user.reports.length ? (
            <ul className="-mx-3">
              {user.reports.map((report) => (
                <li key={report.id}>
                  <Link href={`/reports/${report.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-3xl px-3 py-3.5 transition-colors hover:bg-hover focus-visible:-outline-offset-2">
                    <span className="min-w-0 grow basis-52">
                      <span className="block truncate font-semibold">{report.title}</span>
                      <span className="text-[15px] tabular-nums text-muted">
                        {report.code}, {ago(report.createdAt)}
                      </span>
                    </span>
                    <StatusTag status={report.status} />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-6 text-muted">Nothing yet.</p>
          )}
        </Section>
        <div className="space-y-10">
          {can.canEditUsers && !isMe && (
            <form
              key={`${user.role}${user.region?.id}${user.team?.id}${regions.data?.length}${teams.data?.length}`}
              className="panel space-y-5 p-6"
              onSubmit={(event) => {
                event.preventDefault()
                const { username, role, regionId, teamId } = Object.fromEntries(new FormData(event.currentTarget))
                patch({ username, regionId: regionId || null, teamId: teamId || null, ...(can.canAssignUserRoles && { role }) })
              }}
            >
              <Input label="Name" name="username" defaultValue={user.username} error={save.fields.username} required />
              <Select label="Role" name="role" defaultValue={user.role} disabled={!can.canAssignUserRoles} hint="A new role signs them out once.">
                {(Object.keys(ROLES) as Role[]).map((role) => (
                  <option key={role} value={role}>
                    {ROLES[role].name}
                  </option>
                ))}
              </Select>
              <Select label="Region" name="regionId" defaultValue={user.region?.id ?? ""}>
                <option value="">No region</option>
                {regions.data?.map((region) => (
                  <option key={region.id} value={region.id}>
                    {region.name}
                  </option>
                ))}
              </Select>
              {user.role !== "CITIZEN" && (
                <Select label="Team" name="teamId" defaultValue={user.team?.id ?? ""}>
                  <option value="">No team</option>
                  {teams.data
                    ?.filter(({ kind }) => kind === "INTERNAL")
                    .map((team) => (
                      <option key={team.id} value={team.id}>
                        {team.name}
                      </option>
                    ))}
                </Select>
              )}
              <Button type="submit" busy={save.isPending} className="w-full">
                Save
              </Button>
            </form>
          )}
          {statuses.length > 0 && (
            <Section title="Where they stand">
              <Bars rows={statuses.map(([status, value]) => ({ key: status, label: STATUSES[status], value }))} />
            </Section>
          )}
          {can.canSuspendUsers && !isMe && (
            <section className="flex flex-wrap gap-2 *:grow" aria-label="Account">
              <Button look="plain" onClick={() => (user.isActive ? setAsking("pause") : patch({ isActive: true }))} busy={save.isPending && !user.isActive}>
                {user.isActive ? <Pause className="size-4.5" /> : <Play className="size-4.5" />}
                {user.isActive ? "Pause account" : "Restore account"}
              </Button>
              <Button look="plain" className="!text-danger" onClick={() => setAsking("remove")}>
                <UserX className="size-4.5" />
                Close account
              </Button>
            </section>
          )}
        </div>
      </div>
      <Confirm
        open={asking === "pause"}
        onClose={() => setAsking(null)}
        onConfirm={() => patch({ isActive: false })}
        busy={save.isPending}
        title={`Pause ${user.username}?`}
        description="They are signed out now and can't sign in until you restore the account."
        action="Pause"
      />
      <Confirm
        open={asking === "remove"}
        onClose={() => setAsking(null)}
        onConfirm={() => remove.send({ path: `/users/${id}`, method: "DELETE" })}
        busy={remove.isPending}
        title={`Close the account of ${user.username}?`}
        description="Their name, email and picture are removed for good. Their reports stay without a name."
        action="Close account"
      />
    </div>
  )
}

"use client"

import { Lock } from "lucide-react"
import { Failed, PageHeader, Rows } from "@/components/ui/bits"
import { Toggle } from "@/components/ui/field"
import { PERMISSIONS, ROLES } from "@/lib/format"
import { useGet, useSend } from "@/lib/hooks"
import type { Permissions as Policy, Role } from "@/lib/types"

const COLUMNS: Role[] = ["WORKER", "OFFICER", "ADMIN"]
const LOCKED = ["canToggleSystemPolicy", "canAssignUserRoles"]

export const Permissions = () => {
  const { data, error, refetch } = useGet<Record<Role, Policy>>("/policies")
  const { send, isPending, variables } = useSend({ refresh: ["/policies"] })
  const pending = isPending ? (variables as { path: string; body: { permissions: Policy } }) : null
  return (
    <>
      <PageHeader title="Permissions" note="Changes count from the next click. Residents always see and manage only their own reports." />
      <div className="max-w-5xl sm:-mx-4">
        {error ? (
          <Failed error={error} retry={refetch} />
        ) : !data ? (
          <Rows />
        ) : (
          <table className="w-full table-fixed text-[15px] sm:text-base">
            <thead className="text-left">
              <tr>
                <th className="sticky top-18 z-10 bg-white py-4 text-[15px] font-medium text-muted sm:pl-4">What they can do</th>
                {COLUMNS.map((role) => (
                  <th key={role} className="sticky top-18 z-10 w-17 bg-white py-4 text-center text-[13px] font-semibold sm:w-36 sm:text-[15px]">
                    <span className="inline-flex flex-col items-center gap-1.5 sm:flex-row sm:gap-2">
                      <span className="size-2.5 rounded-full" style={{ background: ROLES[role].color }} />
                      {role === "ADMIN" ? "Admin" : ROLES[role].name}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {PERMISSIONS.map(([name, label]) => (
                <tr key={name} className="transition-colors hover:bg-fill">
                  <th scope="row" className="rounded-l-2xl py-3.5 pr-3 text-left font-medium sm:pl-4">
                    {label}
                  </th>
                  {COLUMNS.map((role) => {
                    const path = `/policies/${role}`
                    const changing = pending?.path === path ? pending.body.permissions[name] : undefined
                    return (
                      <td key={role} data-role={role} className="py-3.5 text-center align-middle leading-none last:rounded-r-2xl">
                        {role === "ADMIN" && LOCKED.includes(name) ? (
                          <Lock className="mx-auto size-4.5 text-muted" aria-label="Always on for administrators" />
                        ) : (
                          <Toggle
                            aria-label={`${ROLES[role].name}: ${label}`}
                            checked={changing ?? data[role][name]}
                            disabled={isPending}
                            onChange={(value) => send({ path, method: "PUT", body: { permissions: { [name]: value } } })}
                          />
                        )}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  )
}

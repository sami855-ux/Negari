"use client"

import { CalendarClock, CalendarX2, EllipsisVertical, Pencil, Plus } from "lucide-react"
import { useState } from "react"
import { AreaMap } from "@/components/map"
import { useMe } from "@/components/shell/live"
import { Empty, Failed, PageHeader, Rows, Switcher } from "@/components/ui/bits"
import { Button } from "@/components/ui/button"
import { Confirm } from "@/components/ui/dialog"
import { Menu, MenuItem } from "@/components/ui/menu"
import { useList, useSend } from "@/lib/hooks"
import type { Plan } from "@/lib/types"
import { PlanCard } from "./plan-card"
import { PlanDialog } from "./plan-form"

export const Planned = () => {
  const me = useMe()
  const [state, setState] = useState<"upcoming" | "past">("upcoming")
  const [active, setActive] = useState<string | null>(null)
  const [editing, setEditing] = useState<Partial<Plan> | null>(null)
  const [cancelling, setCancelling] = useState<Plan | null>(null)
  const { data, error, refetch } = useList<Plan>(`/plans?state=${state}&pageSize=100`)
  const cancel = useSend({ done: "Cancelled. The residents have been told.", onDone: () => setCancelling(null), refresh: ["/plans", "/public/plans", "/stats/trouble-spots"] })
  const plans = data?.data ?? []
  const canPlan = me.permissions.canPlanWork
  return (
    <>
      <PageHeader title="Planned work">
        <Switcher
          label="Show"
          value={state}
          onChange={setState}
          options={[
            { value: "upcoming", label: "Coming up" },
            { value: "past", label: "Past" },
          ]}
        />
        {canPlan && (
          <Button onClick={() => setEditing({})}>
            <Plus className="size-4.5" />
            Plan work
          </Button>
        )}
      </PageHeader>
      {error ? (
        <Failed error={error} retry={refetch} />
      ) : (
        <div className="grid grid-cols-1 gap-x-8 gap-y-6 lg:h-[calc(100dvh-13.5rem)] lg:min-h-110 lg:grid-cols-[25rem_minmax(0,1fr)]">
          <div className="h-[42dvh] min-h-72 lg:order-2 lg:h-auto">
            <AreaMap className="!rounded-4xl" activeKey={active} onPick={setActive} areas={plans.map(({ id, title, latitude, longitude, radius }) => ({ key: id, title, latitude, longitude, radius }))} />
          </div>
          <div className="min-h-0 overflow-y-auto max-lg:-mx-3 max-lg:px-3 lg:-ml-3 lg:pl-3">
            {!data ? (
              <Rows count={4} />
            ) : plans.length ? (
              <ul className="stagger space-y-1">
                {plans.map((plan) => (
                  <li
                    key={plan.id}
                    className="group relative -mx-3 rounded-3xl p-3 transition-colors hover:bg-hover data-[active=true]:bg-role-soft"
                    data-active={plan.id === active}
                    onPointerEnter={() => setActive(plan.id)}
                  >
                    <button type="button" onClick={() => setActive(plan.id)} className="block w-full rounded-2xl pr-10 focus-visible:-outline-offset-2">
                      <PlanCard plan={plan} isActive={plan.id === active} />
                      {plan.description && plan.id === active && <span className="mt-3 block animate-fade text-left leading-relaxed">{plan.description}</span>}
                    </button>
                    {canPlan && state === "upcoming" && (
                      <span className="absolute right-2 top-2">
                        <Menu
                          trigger={
                            <Button look="quiet" size="icon" aria-label={`More for ${plan.title}`}>
                              <EllipsisVertical className="size-5" />
                            </Button>
                          }
                        >
                          <MenuItem onSelect={() => setEditing(plan)}>
                            <Pencil />
                            Change
                          </MenuItem>
                          <MenuItem danger onSelect={() => setCancelling(plan)}>
                            <CalendarX2 />
                            Cancel it
                          </MenuItem>
                        </Menu>
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <Empty icon={CalendarClock} title={state === "upcoming" ? "Nothing is planned" : "Nothing yet"}>
                {canPlan ? "Tell residents before the water goes off or a street closes." : "Planned work near you shows up here."}
              </Empty>
            )}
          </div>
        </div>
      )}
      <PlanDialog plan={editing} onClose={() => setEditing(null)} />
      <Confirm
        open={Boolean(cancelling)}
        onClose={() => setCancelling(null)}
        onConfirm={() => cancel.send({ path: `/plans/${cancelling!.id}/cancel` })}
        busy={cancel.isPending}
        title="Cancel this work?"
        description="Everyone who was told gets a message that it isn't happening."
        action="Cancel the work"
      />
    </>
  )
}

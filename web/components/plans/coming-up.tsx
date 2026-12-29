"use client"

import { Section, TextLink } from "@/components/ui/bits"
import { useMe } from "@/components/shell/live"
import { useList } from "@/lib/hooks"
import type { Plan } from "@/lib/types"
import { PlanCard } from "./plan-card"

/** Work in the area of a resident first, then the rest of the city. */
export const ComingUp = () => {
  const me = useMe()
  const { data } = useList<Plan>("/plans?state=upcoming&pageSize=100")
  if (!data?.data.length) return null
  const isMine = (plan: Plan) => plan.region?.id === me.region?.id
  const plans = me.region ? data.data.toSorted((a, b) => Number(isMine(b)) - Number(isMine(a))) : data.data
  return (
    <Section title="Planned work" more={<TextLink href="/planned">See all</TextLink>}>
      <ul className="grid grid-cols-1 gap-3 pt-1 md:grid-cols-2 xl:grid-cols-3">
        {plans.slice(0, 3).map((plan) => (
          <li key={plan.id} className="panel p-5">
            <PlanCard plan={plan} />
          </li>
        ))}
      </ul>
    </Section>
  )
}

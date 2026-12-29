"use client"

import { Plus, Receipt, X } from "lucide-react"
import { type FormEvent, useState } from "react"
import { useMe } from "@/components/shell/live"
import { Chips } from "@/components/ui/bits"
import { Button } from "@/components/ui/button"
import { Dialog, DialogActions } from "@/components/ui/dialog"
import { Input } from "@/components/ui/field"
import { COST_KINDS, money } from "@/lib/format"
import { useSend } from "@/lib/hooks"
import type { Cost, CostKind, Report } from "@/lib/types"

const REFRESH = ["/reports/", "/stats/costs"]
const HINTS: Record<CostKind, [string, string]> = {
  MATERIAL: ["Cold asphalt", "bags"],
  LABOR: ["Crew of two", "days"],
  TRANSPORT: ["Truck", "trips"],
  OTHER: ["Permit", ""],
}

const CostForm = ({ report, onClose }: { report: Report; onClose: () => void }) => {
  const [kind, setKind] = useState<CostKind>("MATERIAL")
  const [quantity, setQuantity] = useState("1")
  const [price, setPrice] = useState("")
  const { send, isPending, fields } = useSend({ done: "Cost added", onDone: onClose, refresh: REFRESH })
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const { name, unit } = Object.fromEntries(new FormData(event.currentTarget))
    send({ path: `/reports/${report.id}/costs`, body: { kind, name, unit: unit || undefined, quantity, unitPrice: price } })
  }
  const total = Number(quantity) * Number(price)
  const [name, unit] = HINTS[kind]
  return (
    <form onSubmit={submit} className="space-y-5">
      <Chips label="Kind" value={kind} onChange={setKind} options={(Object.keys(COST_KINDS) as CostKind[]).map((value) => ({ value, label: COST_KINDS[value] }))} className="!mx-0 !flex-wrap !px-0" />
      <Input label="What was it for?" name="name" placeholder={name} minLength={2} maxLength={100} required error={fields.name} />
      <div className="grid grid-cols-2 gap-4">
        <Input label="How much" type="number" min="0.01" step="any" value={quantity} onChange={(event) => setQuantity(event.target.value)} required error={fields.quantity} />
        <Input label="Unit (optional)" name="unit" placeholder={unit} maxLength={20} error={fields.unit} />
      </div>
      <Input label="Price for one, in birr" type="number" min="0" step="any" inputMode="decimal" value={price} onChange={(event) => setPrice(event.target.value)} required error={fields.unitPrice} />
      <p className="flex items-baseline justify-between rounded-3xl bg-role-soft px-5 py-4 text-role-deep" aria-live="polite">
        Together
        <span className="text-xl font-semibold tabular-nums">{money(Number.isFinite(total) ? total : 0)}</span>
      </p>
      <DialogActions onClose={onClose}>
        <Button type="submit" busy={isPending}>
          Add cost
        </Button>
      </DialogActions>
    </form>
  )
}

const Row = ({ cost, onRemove, busy }: { cost: Cost; onRemove?: () => void; busy: boolean }) => (
  <li className="flex items-center gap-3 py-2.5">
    <span className="min-w-0 grow">
      <span className="block truncate font-medium">{cost.name}</span>
      <span className="block truncate text-[15px] text-muted">
        {COST_KINDS[cost.kind]}
        {(cost.quantity !== 1 || cost.unit) && `, ${cost.quantity.toLocaleString("en")} ${cost.unit ?? "x"} for ${money(cost.unitPrice)} each`}
      </span>
    </span>
    <span className="shrink-0 font-medium tabular-nums">{money(cost.total)}</span>
    {onRemove && (
      <Button look="quiet" size="icon" className="-mr-2 !size-9 !text-muted" aria-label={`Remove ${cost.name}`} busy={busy} onClick={onRemove}>
        {!busy && <X className="size-4.5" />}
      </Button>
    )}
  </li>
)

export const Costs = ({ report }: { report: Report }) => {
  const me = useMe()
  const [isAdding, setIsAdding] = useState(false)
  const remove = useSend({ done: "Cost removed", refresh: REFRESH })
  const { costs = [], costTotal = 0, actions } = report
  const canAdd = actions?.includes("cost")
  const canRemove = (cost: Cost) => canAdd && (me.role !== "WORKER" || cost.addedBy?.id === me.id)
  return (
    <>
      <div className="panel p-6">
        {costs.length ? (
          <>
            <ul>
              {costs.map((cost) => (
                <Row
                  key={cost.id}
                  cost={cost}
                  busy={remove.isPending && remove.variables?.path.endsWith(cost.id)}
                  onRemove={canRemove(cost) ? () => remove.send({ path: `/reports/${report.id}/costs/${cost.id}`, method: "DELETE" }) : undefined}
                />
              ))}
            </ul>
            <p className="mt-2 flex items-baseline justify-between border-t-2 border-white pt-4 text-lg font-semibold">
              Together
              <span className="tabular-nums">{money(costTotal)}</span>
            </p>
          </>
        ) : (
          <p className="flex items-center gap-3 text-muted">
            <Receipt className="size-5 shrink-0" aria-hidden />
            No costs yet. Materials, labor and transport go here.
          </p>
        )}
        {canAdd && (
          <Button look="white" className="mt-5 w-full" onClick={() => setIsAdding(true)}>
            <Plus className="size-4.5" />
            Add a cost
          </Button>
        )}
      </div>
      <Dialog open={isAdding} onClose={() => setIsAdding(false)} title="Add a cost" description="Only staff see costs.">
        {isAdding && <CostForm report={report} onClose={() => setIsAdding(false)} />}
      </Dialog>
    </>
  )
}

import { Plus, X } from "lucide-react"
import type { EmergencyNumber } from "@/components/report/emergency"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/field"

type Props = { value: EmergencyNumber[]; onChange: (value: EmergencyNumber[]) => void; fields: Record<string, string> }

export const EmergencyNumbers = ({ value, onChange, fields }: Props) => {
  const change = (index: number, part: Partial<EmergencyNumber>) => onChange(value.map((row, other) => (other === index ? { ...row, ...part } : row)))
  return (
    <div className="space-y-2">
      {value.map((row, index) => (
        <div key={index} className="flex animate-fade items-start gap-2">
          <div className="grid grow grid-cols-[1.4fr_1fr] gap-2">
            <Input label="Name" hideLabel placeholder="Ambulance" value={row.label} onChange={(event) => change(index, { label: event.target.value })} required error={fields[`emergencyNumbers.${index}.label`]} />
            <Input label="Number" hideLabel type="tel" placeholder="907" value={row.number} onChange={(event) => change(index, { number: event.target.value })} required error={fields[`emergencyNumbers.${index}.number`]} />
          </div>
          <Button look="quiet" size="icon" className="mt-0.5" aria-label={`Remove ${row.label || "this number"}`} onClick={() => onChange(value.filter((_, other) => other !== index))}>
            <X className="size-4.5" />
          </Button>
        </div>
      ))}
      {value.length < 6 && (
        <Button look="plain" onClick={() => onChange([...value, { label: "", number: "" }])}>
          <Plus className="size-4.5" />
          Add a number
        </Button>
      )}
    </div>
  )
}

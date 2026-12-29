import { Phone } from "lucide-react"

export type EmergencyNumber = { label: string; number: string }

/** The numbers an administrator entered. Negari never stands in for an emergency call. */
export const Emergency = ({ numbers, title = "Is anyone in danger right now? Call first." }: { numbers?: EmergencyNumber[]; title?: string }) =>
  numbers?.length ? (
    <section className="animate-rise rounded-[1.75rem] bg-danger-soft p-5 text-left sm:p-6">
      <h2 className="font-semibold text-danger">{title}</h2>
      <ul className="mt-3.5 flex flex-wrap gap-2">
        {numbers.map(({ label, number }) => (
          <li key={number}>
            <a href={`tel:${number.replace(/\s/g, "")}`} className="flex h-11 items-center gap-2.5 rounded-full bg-white px-4.5 font-medium transition-colors hover:bg-danger hover:text-white">
              <Phone className="size-4.5" aria-hidden />
              {label}
              <strong className="font-semibold tabular-nums">{number}</strong>
            </a>
          </li>
        ))}
      </ul>
    </section>
  ) : null

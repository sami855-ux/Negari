import clsx from "clsx"
import { ArrowRight } from "lucide-react"

export const TrackForm = ({ code = "", className }: { code?: string; className?: string }) => (
  <form action="/track" className={clsx("flex h-15 items-center rounded-full bg-field pl-6 pr-1.5 transition-shadow focus-within:shadow-[0_0_0_2px_var(--role)]", className)}>
    <input
      name="code"
      defaultValue={code}
      placeholder="NG-00042"
      aria-label="Report code"
      required
      pattern="\s*([Nn][Gg]-?)?\d{1,9}\s*"
      title="A code looks like NG-00042"
      autoComplete="off"
      className="min-w-0 grow bg-transparent text-lg tabular-nums placeholder:text-faint focus:outline-none"
    />
    <button type="submit" aria-label="Track this report" className="grid size-12 shrink-0 place-items-center rounded-full bg-role text-white transition-colors hover:bg-role-deep">
      <ArrowRight className="size-5" />
    </button>
  </form>
)

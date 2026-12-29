import { ArrowRight } from "lucide-react"

export const TrackForm = ({ code = "", className }: { code?: string; className?: string }) => (
  <form action="/track" className={className}>
    <label htmlFor="code" className="mb-1.5 block text-sm font-medium">
      Have a report code?
    </label>
    <div className="flex h-12 max-w-sm items-center rounded-lg border border-line bg-card pl-4 transition-[border-color,box-shadow] focus-within:border-role focus-within:ring-3 focus-within:ring-role-soft hover:border-[#c9d0d4]">
      <input
        id="code"
        name="code"
        defaultValue={code}
        placeholder="NG-00042"
        required
        pattern="\s*([Nn][Gg]-?)?\d{1,9}\s*"
        title="A code looks like NG-00042"
        autoComplete="off"
        className="min-w-0 grow bg-transparent tabular-nums placeholder:text-[#8b959b] focus:outline-none"
      />
      <button type="submit" aria-label="Track this report" className="m-1 grid size-10 place-items-center rounded-md bg-ink text-white transition-colors hover:bg-[#2b3237]">
        <ArrowRight className="size-4.5" />
      </button>
    </div>
  </form>
)

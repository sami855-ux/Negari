import { Done } from "@/components/done"
import { LinkButton } from "@/components/ui/button"
import { ROLES } from "@/lib/format"
import type { Report, Role } from "@/lib/types"

const WAY: [Role, string][] = [
  ["OFFICER", "An officer checks it"],
  ["WORKER", "A worker fixes it"],
  ["CITIZEN", "You confirm that it's fixed"],
]

export const Sent = ({ report }: { report: Report }) => (
  <div className="mx-auto flex max-w-lg flex-col items-center py-6 text-center sm:py-12">
    <Done className="size-28 text-role" />
    <h1 className="display mt-8 text-[clamp(2.2rem,5vw,3.2rem)]">Thank you</h1>
    <p className="mt-3 text-lg leading-relaxed text-muted">
      Your report is on its way. Its code is <strong className="font-semibold text-ink">{report.code}</strong>.
    </p>
    <ol className="panel stagger mt-9 w-full space-y-4 p-6 text-left">
      {WAY.map(([role, text]) => (
        <li key={role} className="flex items-center gap-4 text-lg font-medium">
          <span className="size-3 rounded-full" style={{ background: ROLES[role].color }} aria-hidden />
          {text}
        </li>
      ))}
    </ol>
    <div className="mt-8 flex w-full flex-wrap gap-2 *:grow">
      <LinkButton size="lg" href={`/reports/${report.id}`}>
        Follow this report
      </LinkButton>
      <LinkButton size="lg" look="plain" href="/dashboard">
        Home
      </LinkButton>
    </div>
  </div>
)

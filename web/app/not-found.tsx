import { Mark } from "@/components/logo"
import { Arcs } from "@/components/ring"
import { LinkButton } from "@/components/ui/button"

const LOST = Array.from({ length: 6 }, (_, index) => ({ label: String(index), role: "CITIZEN" as const, state: index < 2 ? ("done" as const) : ("next" as const) }))

const NotFound = () => (
  <main className="grid min-h-dvh place-content-center justify-items-center px-6 py-10 text-center">
    <span className="relative mb-9 grid size-40 place-items-center">
      <Arcs steps={LOST} width={5} className="absolute inset-0" />
      <Mark className="size-16" />
    </span>
    <h1 className="display text-[clamp(2.25rem,6vw,3.5rem)]">This page doesn&apos;t exist</h1>
    <p className="mt-4 text-lg text-muted">The link may be old or mistyped.</p>
    <LinkButton href="/" size="lg" className="mt-8">
      Go to the start
    </LinkButton>
  </main>
)

export default NotFound

import { Logo } from "@/components/logo"
import { LinkButton } from "@/components/ui/button"

const NotFound = () => (
  <main className="grid min-h-dvh place-content-center justify-items-center gap-2 px-6 text-center">
    <Logo className="mb-6" />
    <h1 className="text-2xl font-semibold">This page doesn&apos;t exist</h1>
    <p className="text-muted">The link may be old or mistyped.</p>
    <LinkButton href="/" look="dark" className="mt-4">
      Go to the start
    </LinkButton>
  </main>
)

export default NotFound

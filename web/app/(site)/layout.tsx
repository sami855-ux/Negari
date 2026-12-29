import Link from "next/link"
import type { ReactNode } from "react"
import { Logo } from "@/components/logo"
import { LinkButton } from "@/components/ui/button"
import { getMe } from "@/lib/session"

const LINKS = [
  ["/#roles", "How it works"],
  ["/#map", "Map"],
  ["/track", "Track a report"],
  ["/download", "Get the app"],
]

const SiteLayout = async ({ children }: { children: ReactNode }) => {
  const me = await getMe().catch(() => null)
  return (
    <>
      <header className="sticky top-0 z-[600] border-b border-line bg-paper/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center gap-8 px-5 sm:px-8">
          <Link href="/" aria-label="Negari, start page" className="flex">
            <Logo />
          </Link>
          <nav className="hidden grow gap-7 text-[15px] text-muted md:flex" aria-label="Main">
            {LINKS.map(([href, label]) => (
              <Link key={href} href={href} className="transition-colors hover:text-ink">
                {label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            {me ? (
              <LinkButton href="/dashboard" look="dark">
                Open Negari
              </LinkButton>
            ) : (
              <>
                <LinkButton href="/login" look="quiet">
                  Sign in
                </LinkButton>
                <LinkButton href="/signup" look="dark" className="max-sm:!hidden">
                  Create an account
                </LinkButton>
              </>
            )}
          </div>
        </div>
      </header>
      {children}
      <footer className="border-t border-line bg-card">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-x-10 gap-y-5 px-5 py-10 sm:px-8">
          <Logo />
          <nav className="flex flex-wrap gap-x-7 gap-y-2 text-[15px] text-muted" aria-label="Footer">
            {[...LINKS, ["/login", "Sign in"], ["https://github.com/sami855-ux/Negari", "Source code"]].map(([href, label]) => (
              <Link key={href} href={href} className="transition-colors hover:text-ink">
                {label}
              </Link>
            ))}
          </nav>
        </div>
      </footer>
    </>
  )
}

export default SiteLayout

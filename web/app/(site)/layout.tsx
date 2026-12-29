import Link from "next/link"
import type { ReactNode } from "react"
import { SiteMenu } from "@/components/landing/site-menu"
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
      <header className="sticky top-3 z-[600] mx-auto mt-6 max-w-[1240px] px-6 sm:px-8">
        <div className="flex h-17 items-center gap-6 rounded-full bg-white/96 pl-6 pr-3 shadow-float backdrop-blur-md">
          <Link href="/" aria-label="Negari, start page" className="flex rounded-full">
            <Logo />
          </Link>
          <nav className="mx-auto hidden gap-1 md:flex" aria-label="Main">
            {LINKS.map(([href, label]) => (
              <Link key={href} href={href} className="flex h-11 items-center rounded-full px-4 text-[15px] font-medium text-muted transition-colors hover:bg-fill hover:text-ink">
                {label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-1.5 max-md:ml-auto">
            {me ? (
              <LinkButton href="/dashboard">Open Negari</LinkButton>
            ) : (
              <>
                <LinkButton href="/login" look="quiet">
                  Sign in
                </LinkButton>
                <LinkButton href="/signup" className="max-lg:!hidden">
                  Create an account
                </LinkButton>
              </>
            )}
            <SiteMenu links={me ? LINKS : [...LINKS, ["/signup", "Create an account"]]} />
          </div>
        </div>
      </header>
      {children}
      <footer className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-x-10 gap-y-6 px-5 py-14 sm:px-8">
        <Logo />
        <nav className="-mx-4 flex flex-wrap gap-x-1" aria-label="Footer">
          {[...LINKS, ["/login", "Sign in"], ["https://github.com/sami855-ux/Negari", "Source code"]].map(([href, label]) => (
            <Link key={href} href={href} className="flex h-10 items-center rounded-full px-4 text-[15px] text-muted transition-colors hover:bg-fill hover:text-ink">
              {label}
            </Link>
          ))}
        </nav>
      </footer>
    </>
  )
}

export default SiteLayout

"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useRef } from "react"
import { useMe } from "./live"
import { isAt, setupFor } from "./nav"

export const SetupTabs = () => {
  const pathname = usePathname()
  const pages = setupFor(useMe())
  const here = useRef<HTMLAnchorElement>(null)
  useEffect(() => {
    here.current?.scrollIntoView({ block: "nearest", inline: "center" })
  }, [pathname])
  if (pages.length < 3) return null
  return (
    <nav className="no-bar -mx-4 mb-8 flex gap-1 overflow-x-auto px-4 sm:mx-0 sm:px-0" aria-label="Setup">
      {pages.map(({ href, label }) => {
        const isHere = isAt(pathname, href)
        return (
          <Link
            key={href}
            ref={isHere ? here : undefined}
            href={href}
            aria-current={isHere ? "page" : undefined}
            className="flex h-10 shrink-0 items-center rounded-full px-4 text-[15px] font-medium text-muted transition-colors hover:bg-fill hover:text-ink focus-visible:-outline-offset-2 aria-[current=page]:bg-role-soft aria-[current=page]:text-role-deep"
          >
            {label}
          </Link>
        )
      })}
    </nav>
  )
}

"use client"

import clsx from "clsx"
import { CloudOff, LifeBuoy, LogOut, Menu as MenuIcon, PanelLeftClose, PanelLeftOpen, Plus, UserRound } from "lucide-react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { Tooltip } from "radix-ui"
import { type ReactNode, useState, useSyncExternalStore } from "react"
import { Mark } from "@/components/logo"
import { Avatar } from "@/components/ui/bits"
import { LinkButton } from "@/components/ui/button"
import { Dialog } from "@/components/ui/dialog"
import { Menu, MenuItem } from "@/components/ui/menu"
import { api } from "@/lib/api"
import { ROLES } from "@/lib/format"
import { loadPage } from "@/lib/navigate"
import type { Me } from "@/lib/types"
import { Alerts } from "./alerts"
import { HELP, type Item, groupsFor, isOn, useCounts } from "./nav"
import { Bells } from "./notices"
import { Search } from "./search"

const signOut = async () => {
  await api("/auth/logout", { method: "POST" }).catch(() => {})
  loadPage("/login")
}

const Badge = ({ value, className }: { value: number; className?: string }) =>
  value > 0 ? (
    <span className={clsx("grid h-5 min-w-5 place-items-center rounded-full bg-danger px-1.5 text-xs font-semibold tabular-nums text-white", className)}>
      {value > 99 ? "99+" : value}
    </span>
  ) : null

const watchConnection = (change: () => void) => {
  window.addEventListener("online", change)
  window.addEventListener("offline", change)
  return () => {
    window.removeEventListener("online", change)
    window.removeEventListener("offline", change)
  }
}

const Offline = () => {
  const isOnline = useSyncExternalStore(
    watchConnection,
    () => navigator.onLine,
    () => true
  )
  if (isOnline) return null
  return (
    <p role="status" className="fixed inset-x-0 top-20 z-[700] mx-auto flex w-fit animate-pop items-center gap-2.5 rounded-full bg-ink px-5 py-2.5 text-[15px] font-medium text-white shadow-float">
      <CloudOff className="size-4.5" />
      No connection. You see what was loaded.
    </p>
  )
}

const Side = ({ me, counts, isSmall, onToggle }: { me: Me; counts: Record<string, number>; isSmall: boolean; onToggle: () => void }) => {
  const pathname = usePathname()
  const link = (item: Item) => {
    const { href, label, icon: Icon } = item
    return (
    <Tooltip.Root key={href} open={isSmall ? undefined : false}>
      <Tooltip.Trigger asChild>
        <Link
          href={href}
          aria-current={isOn(pathname, item) ? "page" : undefined}
          className={clsx(
            "relative flex h-11 items-center rounded-full font-medium text-muted transition-colors hover:bg-press hover:text-ink aria-[current=page]:bg-role aria-[current=page]:text-white",
            isSmall ? "justify-center" : "gap-3.5 px-4"
          )}
        >
          <Icon className="size-5 shrink-0" aria-hidden />
          <span className={isSmall ? "sr-only" : "grow"}>{label}</span>
          <Badge value={counts[href] ?? 0} className={isSmall ? "absolute -right-0.5 -top-0.5 ring-2 ring-fill" : ""} />
        </Link>
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content side="right" sideOffset={10} className="z-[1000] animate-fade rounded-full bg-ink px-3.5 py-1.5 text-sm font-medium text-white">
          {label}
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
    )
  }
  const ToggleIcon = isSmall ? PanelLeftOpen : PanelLeftClose
  return (
    <Tooltip.Provider delayDuration={150}>
      <aside className={clsx("fixed inset-y-3 left-3 z-[500] hidden flex-col rounded-4xl bg-fill p-3 transition-[width] duration-250 ease-out lg:flex", isSmall ? "w-17" : "w-62")}>
        <div className={clsx("mb-5 flex h-12 shrink-0 items-center", isSmall ? "justify-center" : "justify-between pl-3")}>
          <Link href="/dashboard" aria-label="Negari" className="flex items-center gap-2.5 text-xl font-semibold tracking-[-0.03em] text-role">
            <Mark className="size-7" single />
            {!isSmall && <span className="text-ink">Negari</span>}
          </Link>
          {!isSmall && (
            <button type="button" onClick={onToggle} aria-label="Make the menu smaller" className="grid size-10 place-items-center rounded-full text-muted hover:bg-press hover:text-ink">
              <ToggleIcon className="size-5" />
            </button>
          )}
        </div>
        <nav className={clsx("no-bar grow space-y-6 overflow-y-auto", isSmall && "-mx-1 px-1 pt-1")} aria-label="Main">
          {groupsFor(me).map((group, index) => (
            <div key={index} className="space-y-1">
              {group.map(link)}
            </div>
          ))}
        </nav>
        <div className="space-y-1 pt-3">
          {link(HELP)}
          {isSmall && (
            <button type="button" onClick={onToggle} aria-label="Make the menu wider" className="grid h-11 w-full place-items-center rounded-full text-muted hover:bg-press hover:text-ink">
              <ToggleIcon className="size-5" />
            </button>
          )}
        </div>
      </aside>
    </Tooltip.Provider>
  )
}

/** On phones the menu is a bar that floats at the bottom, like in the app. */
const Dock = ({ me, counts }: { me: Me; counts: Record<string, number> }) => {
  const pathname = usePathname()
  const [isOpen, setIsOpen] = useState(false)
  const groups = groupsFor(me)
  const main = groups[0].slice(0, 4).filter(({ href }) => href !== "/reports" || me.role !== "CITIZEN")
  const rest = [...groups.flat().filter((item) => !main.includes(item)), HELP]
  const button = "relative flex h-14 grow basis-0 flex-col items-center justify-center gap-1 rounded-full text-[11px] font-medium text-muted transition-colors aria-[current=page]:bg-role-soft aria-[current=page]:text-role-deep"
  return (
    <div className="fixed inset-x-3 bottom-3 z-[600] flex items-center gap-2 lg:hidden">
      <nav className="flex h-16 grow items-center rounded-full bg-white p-1 shadow-float" aria-label="Main">
        {main.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} aria-current={isOn(pathname, { href, label, icon: Icon }) ? "page" : undefined} className={button}>
            <Icon className="size-5.5" aria-hidden />
            {label}
            <Badge value={counts[href] ?? 0} className="absolute left-1/2 top-1 ml-1" />
          </Link>
        ))}
        <button type="button" onClick={() => setIsOpen(true)} className={button} aria-expanded={isOpen}>
          <MenuIcon className="size-5.5" aria-hidden />
          Menu
        </button>
      </nav>
      {me.role === "CITIZEN" && pathname !== "/reports/new" && (
        <Link href="/reports/new" aria-label="Report a problem" className="grid size-16 shrink-0 place-items-center rounded-full bg-role text-white shadow-float">
          <Plus className="size-6.5" />
        </Link>
      )}
      <Dialog open={isOpen} onClose={() => setIsOpen(false)} title="Menu">
        <ul className="-mx-2 grid grid-cols-2 gap-2">
          {rest.map(({ href, label, icon: Icon, also }) => (
            <li key={href}>
              <Link href={href} onClick={() => setIsOpen(false)} aria-current={isOn(pathname, { href, label, icon: Icon, also }) ? "page" : undefined} className="panel flex h-full flex-col gap-3 p-4 font-medium aria-[current=page]:!bg-role-soft">
                <Icon className="size-5.5 text-role" aria-hidden />
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </Dialog>
    </div>
  )
}

const Account = ({ me }: { me: Me }) => {
  const router = useRouter()
  return (
    <Menu
      trigger={
        <button type="button" aria-label="Your account" className="rounded-full transition-[scale] active:scale-95">
          <Avatar person={me} />
        </button>
      }
    >
      <div className="px-3.5 pb-3 pt-2">
        <p className="font-semibold">{me.username}</p>
        <p className="text-sm text-muted">
          {ROLES[me.role].name}
          {me.region && `, ${me.region.name}`}
        </p>
      </div>
      <MenuItem onSelect={() => router.push("/profile")}>
        <UserRound />
        Profile
      </MenuItem>
      <MenuItem onSelect={() => router.push("/help")}>
        <LifeBuoy />
        Help
      </MenuItem>
      <MenuItem danger onSelect={signOut}>
        <LogOut />
        Sign out
      </MenuItem>
    </Menu>
  )
}

export const Shell = ({ me, small, children }: { me: Me; small: boolean; children: ReactNode }) => {
  const pathname = usePathname()
  const counts = useCounts()
  const [isSmall, setIsSmall] = useState(small)
  const toggle = () => {
    document.cookie = `menu=${isSmall ? "wide" : "small"}; path=/; max-age=31536000; samesite=lax`
    setIsSmall(!isSmall)
  }
  return (
    <div data-shell={me.role} className={clsx("min-h-dvh transition-[padding] duration-250 ease-out", isSmall ? "lg:pl-20" : "lg:pl-65")}>
      <a href="#content" className="sr-only z-[2000] rounded-full bg-ink px-5 py-3 font-medium text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4">
        Skip to the page
      </a>
      <Side me={me} counts={counts} isSmall={isSmall} onToggle={toggle} />
      <div className="sticky top-0 z-[400] flex h-18 items-center gap-2.5 bg-white/88 px-4 backdrop-blur-lg sm:px-6 lg:px-10">
        <Link href="/dashboard" aria-label="Negari" className="mr-auto text-role lg:hidden">
          <Mark className="size-8" single />
        </Link>
        <Search me={me} />
        <span className="hidden grow lg:block" />
        {me.role === "CITIZEN" && pathname !== "/reports/new" && (
          <LinkButton href="/reports/new" className="max-lg:!hidden">
            <Plus className="size-4.5" />
            Report a problem
          </LinkButton>
        )}
        <Bells unread={counts["/notifications"]} />
        <Account me={me} />
      </div>
      <Offline />
      <main id="content" className="mx-auto max-w-[1320px] px-4 pb-32 pt-5 sm:px-6 lg:px-10 lg:pb-14 lg:pt-6">
        <Alerts me={me} />
        {children}
      </main>
      <Dock me={me} counts={counts} />
    </div>
  )
}

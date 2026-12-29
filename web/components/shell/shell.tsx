"use client"

import clsx from "clsx"
import {
  Bell,
  Gauge,
  Hexagon,
  House,
  Inbox,
  KeyRound,
  LifeBuoy,
  LogOut,
  type LucideIcon,
  Map,
  Menu as MenuIcon,
  MessageSquare,
  Plus,
  ScrollText,
  Settings,
  Star,
  Tags,
  UserCheck,
  Users,
  X,
} from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { type ReactNode, useState } from "react"
import { Logo } from "@/components/logo"
import { Avatar } from "@/components/ui/bits"
import { api } from "@/lib/api"
import { REPORTS_TITLE, ROLES } from "@/lib/format"
import { useGet, useList } from "@/lib/hooks"
import { loadPage } from "@/lib/navigate"
import type { Conversation, Me, Notice, Role } from "@/lib/types"

type Item = { href: string; label: string; icon: LucideIcon; roles?: Role[]; needs?: string }

const STAFF: Role[] = ["OFFICER", "ADMIN"]
const homeLabel: Record<Role, string> = { CITIZEN: "Home", WORKER: "Today", OFFICER: "Overview", ADMIN: "Overview" }

const groupsFor = (role: Role): Item[][] => [
  [
    { href: "/dashboard", label: homeLabel[role], icon: role === "CITIZEN" ? House : Gauge },
    { href: "/reports", label: REPORTS_TITLE[role], icon: Inbox },
    { href: "/map", label: role === "CITIZEN" ? "Around you" : "Map", icon: Map },
    { href: "/messages", label: "Messages", icon: MessageSquare },
    { href: "/notifications", label: "Notifications", icon: Bell },
  ],
  [
    { href: "/feedback", label: "Feedback", icon: Star, roles: STAFF },
    { href: "/performance", label: "Officers", icon: UserCheck, roles: ["ADMIN"] },
    { href: "/people", label: "People", icon: Users, needs: "canViewUsers" },
  ],
  [
    { href: "/categories", label: "Categories", icon: Tags, needs: "canManageCategories" },
    { href: "/regions", label: "Regions", icon: Hexagon, needs: "canManageSettings" },
    { href: "/permissions", label: "Permissions", icon: KeyRound, needs: "canToggleSystemPolicy" },
    { href: "/activity", label: "Activity", icon: ScrollText, roles: ["ADMIN"] },
    { href: "/settings", label: "Settings", icon: Settings, roles: ["ADMIN"], needs: "canManageSettings" },
  ],
]

const useCounts = () => {
  const notices = useList<Notice, { unread: number }>("/notifications?pageSize=1")
  const talks = useGet<Conversation[]>("/messages")
  return {
    "/notifications": notices.data?.meta.unread ?? 0,
    "/messages": talks.data?.reduce((sum, talk) => sum + talk.unread, 0) ?? 0,
  } as Record<string, number>
}

const signOut = async () => {
  await api("/auth/logout", { method: "POST" }).catch(() => {})
  loadPage("/login")
}

const Nav = ({ me, onGo }: { me: Me; onGo: () => void }) => {
  const pathname = usePathname()
  const counts = useCounts()
  const groups = groupsFor(me.role)
    .map((group) => group.filter(({ roles, needs }) => (!roles || roles.includes(me.role)) && (!needs || me.permissions[needs])))
    .filter((group) => group.length)

  const link = ({ href, label, icon: Icon }: Item) => {
    const isActive = pathname === href || pathname.startsWith(`${href}/`)
    return (
      <Link
        key={href}
        href={href}
        onClick={onGo}
        aria-current={isActive ? "page" : undefined}
        className="flex h-10 items-center gap-3 rounded-lg px-3 text-[15px] text-white/75 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-white aria-[current=page]:bg-white/16 aria-[current=page]:font-medium aria-[current=page]:text-white"
      >
        <Icon className="size-4.5" aria-hidden />
        <span className="grow">{label}</span>
        {counts[href] > 0 && (
          <span className="grid h-5 min-w-5 place-items-center rounded-full bg-white px-1.5 text-xs font-semibold tabular-nums text-role-deep">
            {counts[href] > 99 ? "99+" : counts[href]}
          </span>
        )}
      </Link>
    )
  }

  return (
    <>
      <nav className="grow space-y-5 overflow-y-auto px-3 pb-6" aria-label="Main">
        {me.role === "CITIZEN" && (
          <Link
            href="/reports/new"
            onClick={onGo}
            className="flex h-11 items-center justify-center gap-2 rounded-lg bg-white font-medium text-role-deep transition-colors hover:bg-white/90"
          >
            <Plus className="size-4.5" />
            Report a problem
          </Link>
        )}
        {groups.map((group, index) => (
          <div key={index} className={clsx("space-y-0.5", index > 0 && "border-t border-white/14 pt-5")}>
            {group.map(link)}
          </div>
        ))}
      </nav>
      <div className="space-y-0.5 border-t border-white/14 p-3">
        {link({ href: "/help", label: "Help", icon: LifeBuoy })}
        <div className="flex items-center gap-1">
          <Link
            href="/profile"
            onClick={onGo}
            className="flex min-w-0 grow items-center gap-3 rounded-lg px-2 py-2 text-white transition-colors hover:bg-white/10 focus-visible:outline-white"
          >
            <Avatar person={me} />
            <span className="min-w-0">
              <span className="block truncate text-[15px] font-medium leading-tight">{me.username}</span>
              <span className="block truncate text-[13px] text-white/70">
                {ROLES[me.role].name}
                {me.region && `, ${me.region.name}`}
              </span>
            </span>
          </Link>
          <button
            type="button"
            onClick={signOut}
            aria-label="Sign out"
            title="Sign out"
            className="grid size-10 shrink-0 place-items-center rounded-lg text-white/70 hover:bg-white/10 hover:text-white focus-visible:outline-white"
          >
            <LogOut className="size-4.5" />
          </button>
        </div>
      </div>
    </>
  )
}

export const Shell = ({ me, children }: { me: Me; children: ReactNode }) => {
  const [open, setOpen] = useState(false)
  return (
    <div data-shell={me.role} className="min-h-dvh lg:pl-60">
      <a href="#content" className="sr-only z-[2000] rounded-lg bg-card px-4 py-2 focus:not-sr-only focus:fixed focus:left-3 focus:top-3">
        Skip to the page
      </a>
      <div className="sticky top-0 z-[500] flex h-14 items-center justify-between bg-role-deep px-4 text-white lg:hidden">
        <Link href="/dashboard" aria-label="Home" className="flex">
          <Logo single />
        </Link>
        <button type="button" onClick={() => setOpen(true)} aria-label="Open menu" aria-expanded={open} className="-mr-2 grid size-10 place-items-center">
          <MenuIcon className="size-5.5" />
        </button>
      </div>
      {open && <div className="fixed inset-0 z-[900] animate-fade bg-ink/50 lg:hidden" onClick={() => setOpen(false)} />}
      <aside
        className={clsx(
          "fixed inset-y-0 left-0 z-[901] flex w-68 flex-col bg-role-deep transition-[translate,visibility] duration-250 ease-out lg:visible lg:w-60 lg:translate-x-0",
          !open && "invisible -translate-x-full"
        )}
      >
        <div className="flex h-18 shrink-0 items-center justify-between px-6 text-white">
          <Link href="/dashboard" onClick={() => setOpen(false)} className="flex focus-visible:outline-white">
            <Logo single />
          </Link>
          <button type="button" onClick={() => setOpen(false)} aria-label="Close menu" className="-mr-3 grid size-10 place-items-center lg:hidden">
            <X className="size-5" />
          </button>
        </div>
        <Nav me={me} onGo={() => setOpen(false)} />
      </aside>
      <main id="content" className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 lg:px-10 lg:py-9">
        {children}
      </main>
    </div>
  )
}

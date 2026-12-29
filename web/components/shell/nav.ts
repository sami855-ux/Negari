import {
  Banknote,
  Bell,
  CalendarClock,
  Gauge,
  Hexagon,
  House,
  Inbox,
  KeyRound,
  LifeBuoy,
  ListChecks,
  type LucideIcon,
  Map,
  MessageSquare,
  PhoneCall,
  Repeat,
  ScrollText,
  Settings,
  SlidersHorizontal,
  Star,
  Tags,
  UserCheck,
  Users,
  UsersRound,
} from "lucide-react"
import { REPORTS_TITLE } from "@/lib/format"
import { useGet, useList } from "@/lib/hooks"
import type { Conversation, Me, Notice, Role } from "@/lib/types"

export type Item = { href: string; label: string; icon: LucideIcon; roles?: Role[]; needs?: string; also?: string[] }

const STAFF: Role[] = ["OFFICER", "ADMIN"]
const HOME: Record<Role, string> = { CITIZEN: "Home", WORKER: "Today", OFFICER: "Overview", ADMIN: "Overview" }

export const HELP: Item = { href: "/help", label: "Help", icon: LifeBuoy }

const allowed = (me: Me) => ({ roles, needs }: Item) => (!roles || roles.includes(me.role)) && (!needs || me.permissions[needs])

const SETUP: Item[] = [
  { href: "/categories", label: "Categories", icon: Tags, needs: "canManageCategories" },
  { href: "/regions", label: "Regions", icon: Hexagon, needs: "canManageSettings" },
  { href: "/teams", label: "Teams", icon: UsersRound, needs: "canManageSettings" },
  { href: "/on-call", label: "On call", icon: PhoneCall, roles: STAFF },
  { href: "/permissions", label: "Permissions", icon: KeyRound, needs: "canToggleSystemPolicy" },
  { href: "/activity", label: "Activity", icon: ScrollText, roles: ["ADMIN"] },
  { href: "/settings", label: "Settings", icon: Settings, roles: ["ADMIN"], needs: "canManageSettings" },
]

/** Pages that are set up once and rarely opened share one place in the menu. */
export const setupFor = (me: Me) => SETUP.filter(allowed(me))

export const groupsFor = (me: Me) => {
  const setup = setupFor(me)
  const groups: Item[][] = [
    [
      { href: "/dashboard", label: HOME[me.role], icon: me.role === "CITIZEN" ? House : me.role === "WORKER" ? ListChecks : Gauge },
      { href: "/reports", label: REPORTS_TITLE[me.role], icon: Inbox },
      { href: "/map", label: me.role === "CITIZEN" ? "Around you" : "Map", icon: Map },
      { href: "/messages", label: "Messages", icon: MessageSquare },
      { href: "/notifications", label: "Notifications", icon: Bell },
    ],
    [
      { href: "/planned", label: "Planned work", icon: CalendarClock, roles: STAFF },
      { href: "/trouble-spots", label: "Trouble spots", icon: Repeat, roles: STAFF, needs: "canViewAnalytics" },
      { href: "/costs", label: "Costs", icon: Banknote, roles: STAFF, needs: "canViewAnalytics" },
      { href: "/feedback", label: "Feedback", icon: Star, roles: STAFF },
    ],
    [
      { href: "/performance", label: "Officers", icon: UserCheck, roles: ["ADMIN"] },
      { href: "/people", label: "People", icon: Users, needs: "canViewUsers" },
    ],
    setup.length > 2 ? [{ href: setup[0].href, label: "Setup", icon: SlidersHorizontal, also: setup.map(({ href }) => href) }] : setup,
  ]
  return groups.map((group) => group.filter(allowed(me))).filter((group) => group.length)
}

export const isAt = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`)
export const isOn = (pathname: string, { href, also = [href] }: Item) => also.some((path) => isAt(pathname, path))

export const useCounts = () => {
  const notices = useList<Notice, { unread: number }>("/notifications?pageSize=8")
  const talks = useGet<Conversation[]>("/messages")
  return {
    "/notifications": notices.data?.meta.unread ?? 0,
    "/messages": talks.data?.reduce((sum, talk) => sum + talk.unread, 0) ?? 0,
  } as Record<string, number>
}

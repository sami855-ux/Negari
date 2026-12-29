import {
  Bell,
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
  ScrollText,
  Settings,
  Star,
  Tags,
  UserCheck,
  Users,
} from "lucide-react"
import { REPORTS_TITLE } from "@/lib/format"
import { useGet, useList } from "@/lib/hooks"
import type { Conversation, Me, Notice, Role } from "@/lib/types"

export type Item = { href: string; label: string; icon: LucideIcon; roles?: Role[]; needs?: string }

const STAFF: Role[] = ["OFFICER", "ADMIN"]
const HOME: Record<Role, string> = { CITIZEN: "Home", WORKER: "Today", OFFICER: "Overview", ADMIN: "Overview" }

export const HELP: Item = { href: "/help", label: "Help", icon: LifeBuoy }

export const groupsFor = (me: Me) => {
  const groups: Item[][] = [
    [
      { href: "/dashboard", label: HOME[me.role], icon: me.role === "CITIZEN" ? House : me.role === "WORKER" ? ListChecks : Gauge },
      { href: "/reports", label: REPORTS_TITLE[me.role], icon: Inbox },
      { href: "/map", label: me.role === "CITIZEN" ? "Around you" : "Map", icon: Map },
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
  return groups
    .map((group) => group.filter(({ roles, needs }) => (!roles || roles.includes(me.role)) && (!needs || me.permissions[needs])))
    .filter((group) => group.length)
}

export const isAt = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`)

export const useCounts = () => {
  const notices = useList<Notice, { unread: number }>("/notifications?pageSize=8")
  const talks = useGet<Conversation[]>("/messages")
  return {
    "/notifications": notices.data?.meta.unread ?? 0,
    "/messages": talks.data?.reduce((sum, talk) => sum + talk.unread, 0) ?? 0,
  } as Record<string, number>
}

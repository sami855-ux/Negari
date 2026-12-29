export type Role = "CITIZEN" | "WORKER" | "OFFICER" | "ADMIN"
export type Status = "PENDING" | "NEEDS_MORE_INFO" | "VERIFIED" | "IN_PROGRESS" | "RESOLVED" | "REJECTED"
export type Severity = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL"
export type EventType =
  | "REPORTED"
  | "VERIFIED"
  | "INFO_REQUESTED"
  | "INFO_PROVIDED"
  | "REJECTED"
  | "ASSIGNED"
  | "STARTED"
  | "PROGRESS"
  | "RESOLVED"
  | "CONFIRMED"
  | "REOPENED"
  | "ESCALATED"
  | "ALERTED"
  | "ALERT_ANSWERED"
  | "HELD"
  | "RESUMED"
  | "HANDED_BACK"
  | "MOVED"
  | "MERGED"
  | "SEPARATED"
  | "SENT_TO_PARTNER"
  | "PARTNER_ACCEPTED"
  | "PARTNER_DECLINED"
export type HoldReason = "PARTS" | "WEATHER" | "ACCESS" | "OTHER_CREW" | "SAFETY" | "OTHER"
export type CostKind = "MATERIAL" | "LABOR" | "TRANSPORT" | "OTHER"
export type TeamKind = "INTERNAL" | "PARTNER"
export type Permissions = Record<string, boolean>

export type Person = { id: string; username: string; profilePicture: string | null; role: Role }
export type Ring = [number, number][]
export type Polygon = { type: "Polygon"; coordinates: Ring[] }

export type Me = Person & {
  email: string | null
  phone: string | null
  hasPassword: boolean
  locale: string
  createdAt: string
  region: { id: string; name: string; polygon: Polygon } | null
  team: { id: string; name: string } | null
  away: { from: string; until: string | null; isNow: boolean; deputy: Pick<Person, "id" | "username" | "profilePicture"> | null } | null
  standsInFor: { id: string; username: string; until: string | null }[]
  permissions: Permissions
}

export type Category = {
  id: string
  name: string
  description: string | null
  icon: string | null
  color: string | null
  reportCount: number
  team: { id: string; name: string; kind: TeamKind } | null
}
export type CategoryMarkOf = Pick<Category, "id" | "name" | "icon" | "color">

export type Region = {
  id: string
  name: string
  polygon: Polygon
  officers: Person[]
  workers: Person[]
  openReports: number
  budget: number | null
}

export type Team = {
  id: string
  name: string
  kind: TeamKind
  email: string | null
  phone: string | null
  lead: Person | null
  members: (Person & { awayFrom: string | null; awayUntil: string | null })[]
  categories: CategoryMarkOf[]
  openReports: number
}

export type Shift = {
  id: string
  days: number[]
  startsAt: number
  endsAt: number
  isNow: boolean
  user: Person & { hasPhone: boolean; isAway: boolean }
  region: { id: string; name: string } | null
}

export type Plan = {
  id: string
  title: string
  description: string | null
  category: CategoryMarkOf | null
  region: { id: string; name: string } | null
  startsAt: string
  endsAt: string
  latitude: number
  longitude: number
  radius: number
  place: string | null
  state: "PLANNED" | "NOW" | "DONE" | "CANCELLED"
}

export type Cost = {
  id: string
  kind: CostKind
  name: string
  quantity: number
  unit: string | null
  unitPrice: number
  total: number
  addedBy: Person | null
  createdAt: string
}

export type Feedback = {
  id: string
  rating: number
  comment: string | null
  reply: string | null
  repliedAt: string | null
  createdAt: string
}

export type TrailEvent = {
  id: string
  type: EventType
  role: Role | null
  actor?: Person | null
  label?: string | null
  note?: string | null
  images?: string[]
  createdAt: string
}

export type Action =
  | "verify"
  | "request-info"
  | "provide-info"
  | "reject"
  | "assign"
  | "reassign"
  | "start"
  | "progress"
  | "resolve"
  | "confirm"
  | "reopen"
  | "edit"
  | "delete"
  | "withdraw"
  | "support"
  | "answer-alert"
  | "hold"
  | "resume"
  | "hand-back"
  | "merge"
  | "separate"
  | "cost"

export type Report = {
  id: string
  code: string
  title: string
  description: string
  status: Status
  severity: Severity
  images: string[]
  video: string | null
  resolutionImages: string[]
  resolutionNote: string | null
  location: { latitude: number; longitude: number; address: string | null; city: string | null; area: string | null }
  category: CategoryMarkOf | null
  region: { id: string; name: string } | null
  createdAt: string
  resolvedAt: string | null
  supportCount: number
  joinedCount: number
  hold: { since: string; reason: HoldReason; until: string | null; note?: string | null } | null
  isSupported: boolean
  isMine: boolean
  distance?: number
  isAnonymous?: boolean
  isPublic?: boolean
  channel?: "APP" | "SMS" | "TELEGRAM"
  isApproximate?: boolean
  isDanger?: boolean
  alert?: { at: string; answeredAt: string | null; answeredBy: Person | null } | null
  joinedTo?: { id: string; code: string; title: string } | null
  team?: { id: string; name: string; kind: TeamKind } | null
  partner?: { name: string | null; sentAt: string; acceptedAt?: string; reference?: string | null; promisedAt?: string | null } | null
  partnerLink?: string
  proof?: { place: "AT" | "FAR" | "UNKNOWN"; distance?: number | null; source?: "PHOTO" | "PHONE" | null; takenAt?: string | null; isOld?: boolean } | null
  similar?: Report[]
  costs?: Cost[]
  costTotal?: number
  reporter?: Person | null
  officer?: Person | null
  worker?: Person | null
  tags?: string[]
  dueAt?: string | null
  isOverdue?: boolean
  rejectionReason?: string | null
  confirmedAt?: string | null
  reopenCount?: number
  commentCount?: number
  feedback?: Feedback | null
  triage?: {
    category: string | null
    severity: Severity
    confidence: number
    spam: number
    isSpam: boolean
    reason: string
    source: "ai" | "rules"
  } | null
  trail?: TrailEvent[]
  actions?: Action[]
}

export type Comment = {
  id: string
  body: string
  isInternal: boolean
  isReporter: boolean
  isMine: boolean
  author: Person | null
  createdAt: string
}

export type Notice = {
  id: string
  type: string
  title: string
  message: string
  metadata: { reportId?: string; userId?: string; code?: string; planId?: string }
  isRead: boolean
  createdAt: string
}

export type Contact = Person & { isOnline: boolean; lastSeen: string | null; isActive?: boolean }
export type Message = {
  id: string
  conversationId: string
  isMine: boolean
  senderId: string
  text: string | null
  image: string | null
  isRead: boolean
  createdAt: string
}
export type Conversation = { id: string; with: Contact; last: Message; unread: number }

export type User = Person & {
  email: string | null
  phone: string | null
  team: { id: string; name: string } | null
  awayFrom: string | null
  awayUntil: string | null
  deputy: Person | null
  isActive: boolean
  isVerified: boolean
  isOnline: boolean
  lastSeen: string | null
  createdAt: string
  region: { id: string; name: string } | null
  _count: { reportsSubmitted: number; reportsAssignedToMe: number; reportsAssignedToWorker: number }
}

export type PageMeta = { page: number; pageSize: number; total: number; pages: number }

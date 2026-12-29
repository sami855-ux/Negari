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

export type Person = { id: string; username: string; profilePicture: string | null; role: Role }

export type Named = { id: string; name: string }

export type Me = Person & {
  email: string | null
  phone: string | null
  hasPassword: boolean
  locale: string
  createdAt: string
  region: Named | null
  team: Named | null
  away: { from: string; until: string | null; isNow: boolean; deputy: Pick<Person, "id" | "username" | "profilePicture"> | null } | null
  standsInFor: { id: string; username: string; until: string | null }[]
  permissions: Record<string, boolean>
}

export type Category = { id: string; name: string; description: string | null; icon: string | null; color: string | null }
export type CategoryMark = Pick<Category, "id" | "name" | "icon" | "color">

export type Plan = Spot & {
  id: string
  title: string
  description: string | null
  category: CategoryMark | null
  region: Named | null
  startsAt: string
  endsAt: string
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
}

export type TroubleSpot = Spot & {
  id: string
  category: CategoryMark
  region: Named | null
  address: string | null
  times: number
  everyDays: number | null
  lastAt: string
  spent: number
  plan: { id: string; title: string; startsAt: string } | null
  reports: (Pick<Report, "id" | "code" | "title" | "status" | "createdAt">)[]
}

export type Alert = { id: string; code: string; title: string; place: string | null; alertedAt: string; isRaised: boolean }

export type Feedback = { id: string; rating: number; comment: string | null; reply: string | null; repliedAt: string | null; createdAt: string }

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

/** What moves the work on. These wait in the outbox while there is no connection. */
export type Step = Exclude<Action, "edit" | "delete" | "withdraw" | "support" | "merge" | "separate">

export type Spot = { latitude: number; longitude: number }
export type Position = Spot & { accuracy: number }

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
  location: Spot & { address: string | null; city: string | null; area: string | null }
  category: CategoryMark | null
  region: Named | null
  createdAt: string
  resolvedAt: string | null
  supportCount: number
  joinedCount?: number
  hold?: { since: string; reason: HoldReason; until: string | null; note?: string | null } | null
  isSupported: boolean
  isMine: boolean
  distance?: number
  isAnonymous?: boolean
  channel?: "APP" | "SMS" | "TELEGRAM"
  isApproximate?: boolean
  isDanger?: boolean
  alert?: { at: string; answeredAt: string | null; answeredBy: Person | null } | null
  joinedTo?: { id: string; code: string; title: string } | null
  team?: (Named & { kind: TeamKind }) | null
  partner?: { name: string | null; sentAt: string; acceptedAt?: string; reference?: string | null; promisedAt?: string | null } | null
  partnerLink?: string
  proof?: { place: "AT" | "FAR" | "UNKNOWN"; distance?: number | null; takenAt?: string | null; isOld?: boolean } | null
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
  commentCount?: number
  feedback?: Feedback | null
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

export type Contact = Person & { isOnline: boolean; lastSeen: string | null }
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

type Colleague = Person & { region: string | null; team: string | null; isOnline: boolean; away: { until: string | null } | null }
export type Worker = Colleague & { isNearby: boolean; openTasks: number }
export type Officer = Colleague & { openReports: number }
export type Team = Named & { kind: TeamKind; members: Person[]; openReports: number }

export type EmergencyNumber = { label: string; number: string }

export type Config = {
  allowAnonymous: boolean
  reopenDays: number
  emergencyNumbers: EmergencyNumber[]
  proofRadius: number
  phoneNumbers: boolean
  voiceNotes: boolean
  googleClientId: string | null
  webUrl: string
}

export type PageMeta = { page: number; pageSize: number; total: number; pages: number; statuses?: Partial<Record<Status, number>>; unread?: number }
export type Photo = { uri: string; name: string; type: string }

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
export type Permissions = Record<string, boolean>

export type Person = { id: string; username: string; profilePicture: string | null; role: Role }
export type Ring = [number, number][]
export type Polygon = { type: "Polygon"; coordinates: Ring[] }

export type Me = Person & {
  email: string | null
  locale: string
  createdAt: string
  region: { id: string; name: string; polygon: Polygon } | null
  permissions: Permissions
}

export type Category = {
  id: string
  name: string
  description: string | null
  icon: string | null
  color: string | null
  reportCount: number
}

export type Region = {
  id: string
  name: string
  polygon: Polygon
  officers: Person[]
  workers: Person[]
  openReports: number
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
  category: Pick<Category, "id" | "name" | "icon" | "color"> | null
  region: { id: string; name: string } | null
  createdAt: string
  resolvedAt: string | null
  supportCount: number
  isSupported: boolean
  isMine: boolean
  distance?: number
  isAnonymous?: boolean
  isPublic?: boolean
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
  metadata: { reportId?: string; userId?: string; code?: string }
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
  isActive: boolean
  isVerified: boolean
  isOnline: boolean
  lastSeen: string | null
  createdAt: string
  region: { id: string; name: string } | null
  _count: { reportsSubmitted: number; reportsAssignedToMe: number; reportsAssignedToWorker: number }
}

export type PageMeta = { page: number; pageSize: number; total: number; pages: number }

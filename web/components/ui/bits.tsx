"use client"

import clsx from "clsx"
import { ChevronLeft, ChevronRight, CloudOff, type LucideIcon, Star, UserRound } from "lucide-react"
import Link from "next/link"
import { type ReactNode, useState } from "react"
import { ROLES, SEVERITIES, STATUSES } from "@/lib/format"
import type { PageMeta, Person, Role, Severity, Status } from "@/lib/types"
import { Button } from "./button"

const avatarSizes = { sm: "size-7 text-[11px]", md: "size-9 text-[13px]", lg: "size-11 text-[15px]", xl: "size-20 text-2xl" }

export const Avatar = ({
  person,
  size = "md",
  online,
}: {
  person: Pick<Person, "username" | "profilePicture" | "role"> | null
  size?: keyof typeof avatarSizes
  online?: boolean
}) => {
  const [failed, setFailed] = useState("")
  const picture = person?.profilePicture
  const initials = person?.username
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase()
  return (
    <span className="relative inline-block shrink-0">
      <span
        className={clsx("grid place-items-center overflow-hidden rounded-full font-semibold text-white", avatarSizes[size])}
        style={{ background: person ? ROLES[person.role].color : "#8b959b" }}
        aria-hidden
      >
        {picture && picture !== failed ? (
          <img src={picture} alt="" className="size-full object-cover" onError={() => setFailed(picture)} />
        ) : (
          (initials ?? <UserRound className="size-1/2" />)
        )}
      </span>
      {online && <span className="absolute bottom-0 right-0 size-2.5 rounded-full border-2 border-white bg-[#17a05d]" title="Online" />}
    </span>
  )
}

export const RoleTag = ({ role }: { role: Role }) => (
  <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm text-muted">
    <span className="size-2 rounded-full" style={{ background: ROLES[role].color }} />
    {ROLES[role].name}
  </span>
)

const LEVELS: Record<Severity, [number, string]> = {
  LOW: [1, "#7c868c"],
  MEDIUM: [2, "#59636a"],
  HIGH: [3, "#b86a00"],
  CRITICAL: [4, "#b4232c"],
}

export const SeverityTag = ({ severity, short }: { severity: Severity; short?: boolean }) => {
  const [level, color] = LEVELS[severity]
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap text-sm" title={short ? SEVERITIES[severity] : undefined}>
      <span className="flex items-end gap-0.5" aria-hidden>
        {[1, 2, 3, 4].map((step) => (
          <span key={step} className="w-1 rounded-[1px]" style={{ height: 3 + step * 2.5, background: step <= level ? color : "#dbe0e3" }} />
        ))}
      </span>
      <span className={clsx(short && "sr-only")}>{SEVERITIES[severity]}</span>
    </span>
  )
}

const STATUS_LOOK: Record<Status, string> = {
  PENDING: "bg-wash text-ink",
  NEEDS_MORE_INFO: "bg-warn-soft text-warn",
  VERIFIED: "bg-[#e8f0fd] text-[#17479f]",
  IN_PROGRESS: "bg-[#fcefe5] text-[#8f3f07]",
  RESOLVED: "bg-[#e6f3ec] text-[#085c39]",
  REJECTED: "bg-danger-soft text-danger",
}

export const StatusTag = ({ status }: { status: Status }) => (
  <span className={clsx("inline-flex h-6 items-center whitespace-nowrap rounded-md px-2 text-[13px] font-medium", STATUS_LOOK[status])}>
    {STATUSES[status]}
  </span>
)

export const Stars = ({ value, className }: { value: number; className?: string }) => (
  <span className={clsx("inline-flex gap-0.5", className)} role="img" aria-label={`${value} out of 5 stars`}>
    {[1, 2, 3, 4, 5].map((star) => (
      <Star key={star} className={clsx("size-4", star <= Math.round(value) ? "fill-[#e0a100] text-[#e0a100]" : "text-[#c9d0d4]")} />
    ))}
  </span>
)

export const PageHeader = ({ title, children, note }: { title: string; note?: ReactNode; children?: ReactNode }) => (
  <header className="mb-6 flex min-h-10 flex-wrap items-center justify-between gap-x-6 gap-y-4">
    <div>
      <h1 className="text-[26px] font-semibold leading-tight sm:text-[28px]">{title}</h1>
      {note && <p className="mt-1 text-[15px] text-muted">{note}</p>}
    </div>
    {children && <div className="flex flex-wrap gap-2">{children}</div>}
  </header>
)

export const Empty = ({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children?: ReactNode }) => (
  <div className="flex animate-fade flex-col items-center px-6 py-16 text-center">
    <span className="mb-4 grid size-12 place-items-center rounded-full bg-role-soft text-role">
      <Icon className="size-5.5" />
    </span>
    <p className="font-semibold">{title}</p>
    {children && <div className="mt-1 max-w-sm text-[15px] leading-relaxed text-muted">{children}</div>}
  </div>
)

export const Failed = ({ error, retry }: { error: Error; retry: () => void }) => (
  <Empty icon={CloudOff} title="This didn't load">
    <p>{error.message}</p>
    <Button look="plain" className="mt-4" onClick={retry}>
      Try again
    </Button>
  </Empty>
)

export const Skeleton = ({ className }: { className?: string }) => (
  <div className={clsx("animate-pulse rounded-lg bg-[#e6eaec]", className)} aria-hidden />
)

export const Rows = ({ count = 6 }: { count?: number }) => (
  <div className="divide-y divide-line" role="status" aria-label="Loading">
    {Array.from({ length: count }, (_, index) => (
      <div key={index} className="flex items-center gap-4 p-4">
        <Skeleton className="size-10 shrink-0" />
        <div className="grow space-y-2">
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-3 w-1/4" />
        </div>
      </div>
    ))}
  </div>
)

export const Pager = ({ meta, onPage }: { meta?: PageMeta; onPage: (page: number) => void }) => {
  if (!meta || meta.pages < 2) return null
  const { page, pages, pageSize, total } = meta
  return (
    <nav className="flex items-center justify-between border-t border-line px-4 py-3 text-sm text-muted" aria-label="Pages">
      <span className="tabular-nums">
        {(page - 1) * pageSize + 1} to {Math.min(page * pageSize, total)} of {total.toLocaleString("en")}
      </span>
      <span className="flex gap-1">
        <Button look="plain" size="icon" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page">
          <ChevronLeft className="size-4" />
        </Button>
        <Button look="plain" size="icon" disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="Next page">
          <ChevronRight className="size-4" />
        </Button>
      </span>
    </nav>
  )
}

export const Segments = <T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T
  onChange: (value: T) => void
  options: { value: T; label: string; count?: number }[]
  label: string
}) => (
  <div className="flex gap-1 overflow-x-auto [scrollbar-width:none]" role="group" aria-label={label}>
    {options.map((option) => (
      <button
        key={option.value}
        type="button"
        aria-pressed={option.value === value}
        onClick={() => onChange(option.value)}
        className="flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-muted transition-colors hover:bg-wash hover:text-ink aria-pressed:bg-role-soft aria-pressed:text-role-deep"
      >
        {option.label}
        {option.count !== undefined && <span className="tabular-nums opacity-70">{option.count}</span>}
      </button>
    ))}
  </div>
)

export const BackLink = ({ href, children }: { href: string; children: ReactNode }) => (
  <Link href={href} className="-ml-1 mb-4 inline-flex items-center gap-1 text-sm font-medium text-muted hover:text-ink">
    <ChevronLeft className="size-4" />
    {children}
  </Link>
)

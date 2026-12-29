"use client"

import clsx from "clsx"
import { ChevronLeft, ChevronRight, CloudOff, type LucideIcon, Star, UserRound } from "lucide-react"
import Link from "next/link"
import { type ReactNode, useState } from "react"
import { ROLES, SEVERITIES, STATUSES, STATUS_COLORS } from "@/lib/format"
import type { PageMeta, Person, Role, Severity, Status } from "@/lib/types"
import { Button } from "./button"

const avatarSizes = { sm: "size-8 text-xs", md: "size-11 text-[15px]", lg: "size-14 text-lg", xl: "size-24 text-3xl" }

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
    <span className="relative inline-block shrink-0" data-role={person?.role}>
      <span
        className={clsx("grid place-items-center overflow-hidden rounded-full font-medium", person ? "bg-role-soft text-role-deep" : "bg-press text-muted", avatarSizes[size])}
        aria-hidden
      >
        {picture && picture !== failed ? (
          <img src={picture} alt="" className="size-full object-cover" onError={() => setFailed(picture)} />
        ) : (
          (initials ?? <UserRound className="size-1/2" />)
        )}
      </span>
      {online && <span className="absolute bottom-0 right-0 size-3 rounded-full border-2 border-white bg-[#17a05d]" title="Online" />}
    </span>
  )
}

export const RoleTag = ({ role }: { role: Role }) => (
  <span className="inline-flex items-center gap-2 whitespace-nowrap text-[15px] text-muted">
    <span className="size-2 rounded-full" style={{ background: ROLES[role].color }} />
    {ROLES[role].name}
  </span>
)

const LEVELS: Record<Severity, [number, string]> = {
  LOW: [1, "#7b858b"],
  MEDIUM: [2, "#a87b00"],
  HIGH: [3, "#c2570c"],
  CRITICAL: [4, "#b4232c"],
}

export const SeverityTag = ({ severity, short }: { severity: Severity; short?: boolean }) => {
  const [level, color] = LEVELS[severity]
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap text-[15px]" title={short ? SEVERITIES[severity] : undefined}>
      <span className="flex items-end gap-0.5" aria-hidden>
        {[1, 2, 3, 4].map((step) => (
          <span key={step} className="w-1 rounded-full" style={{ height: 4 + step * 2.5, background: step <= level ? color : "#d6dcde" }} />
        ))}
      </span>
      <span className={clsx(short && "sr-only")}>{SEVERITIES[severity]}</span>
    </span>
  )
}

export const StatusDot = ({ status, className = "size-2.5" }: { status: Status; className?: string }) => (
  <span className={clsx("inline-block shrink-0 rounded-full", className)} style={{ background: STATUS_COLORS[status] }} aria-hidden />
)

export const StatusTag = ({ status }: { status: Status }) => (
  <span className="inline-flex items-center gap-2 whitespace-nowrap text-[15px] font-medium">
    <StatusDot status={status} />
    {STATUSES[status]}
  </span>
)

export const Stars = ({ value, className }: { value: number; className?: string }) => (
  <span className={clsx("inline-flex gap-0.5", className)} role="img" aria-label={`${value} out of 5 stars`}>
    {[1, 2, 3, 4, 5].map((star) => (
      <Star key={star} className={clsx("size-4.5", star <= Math.round(value) ? "fill-star text-star" : "text-[#c9d0d4]")} />
    ))}
  </span>
)

export const PageHeader = ({ title, children, note }: { title: string; note?: ReactNode; children?: ReactNode }) => (
  <header className="mb-8 flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
    <div>
      <h1 className="display text-[clamp(2rem,3.6vw,2.75rem)]">{title}</h1>
      {note && <p className="mt-2 text-muted">{note}</p>}
    </div>
    {children && <div className="flex flex-wrap gap-2">{children}</div>}
  </header>
)

export const Section = ({ title, more, children, className }: { title: string; more?: ReactNode; children: ReactNode; className?: string }) => (
  <section className={className}>
    <div className="mb-3 flex items-baseline justify-between gap-4">
      <h2 className="text-[22px] font-semibold">{title}</h2>
      {more}
    </div>
    {children}
  </section>
)

export const TextLink = ({ href, children }: { href: string; children: ReactNode }) => (
  <Link href={href} className="shrink-0 text-[15px] font-semibold text-role hover:underline">
    {children}
  </Link>
)

export const Empty = ({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children?: ReactNode }) => (
  <div className="flex animate-fade flex-col items-center px-6 py-16 text-center">
    <span className="mb-5 grid size-18 place-items-center rounded-full bg-role-soft text-role-deep">
      <Icon className="size-7" strokeWidth={1.75} />
    </span>
    <p className="text-lg font-semibold">{title}</p>
    {children && <div className="mt-1.5 max-w-sm leading-relaxed text-muted">{children}</div>}
  </div>
)

export const Failed = ({ error, retry }: { error: Error; retry: () => void }) => (
  <Empty icon={CloudOff} title="This didn't load">
    <p>{error.message}</p>
    <Button look="plain" className="mt-5" onClick={retry}>
      Try again
    </Button>
  </Empty>
)

export const Skeleton = ({ className }: { className?: string }) => <div className={clsx("animate-pulse rounded-3xl bg-[#e9edee]", className)} aria-hidden />

export const Rows = ({ count = 6 }: { count?: number }) => (
  <div role="status" aria-label="Loading">
    {Array.from({ length: count }, (_, index) => (
      <div key={index} className="flex items-center gap-4 py-3.5">
        <Skeleton className="size-14 shrink-0 !rounded-full" />
        <div className="grow space-y-2.5">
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
    <nav className="mt-6 flex items-center justify-between text-[15px] text-muted" aria-label="Pages">
      <span className="tabular-nums">
        {(page - 1) * pageSize + 1} to {Math.min(page * pageSize, total)} of {total.toLocaleString("en")}
      </span>
      <span className="flex gap-2">
        <Button look="plain" size="icon" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page">
          <ChevronLeft className="size-5" />
        </Button>
        <Button look="plain" size="icon" disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="Next page">
          <ChevronRight className="size-5" />
        </Button>
      </span>
    </nav>
  )
}

type Options<T extends string> = {
  value: T
  onChange: (value: T) => void
  options: { value: T; label: string; count?: number; icon?: LucideIcon }[]
  label: string
  className?: string
}

/** Pills that narrow a list down. */
export const Chips = <T extends string>({ value, onChange, options, label, className }: Options<T>) => (
  <div className={clsx("no-bar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0", className)} role="group" aria-label={label}>
    {options.map((option) => (
      <button
        key={option.value}
        type="button"
        aria-pressed={option.value === value}
        onClick={() => onChange(option.value)}
        className="flex h-11 shrink-0 items-center gap-2 rounded-full bg-field px-4.5 text-[15px] font-medium transition-colors hover:bg-press focus-visible:-outline-offset-2 aria-pressed:bg-role aria-pressed:text-white"
      >
        {option.label}
        {option.count !== undefined && <span className="tabular-nums opacity-65">{option.count}</span>}
      </button>
    ))}
  </div>
)

/** Two or three views of the same thing, with a pill that slides to the chosen one. */
export const Switcher = <T extends string>({ value, onChange, options, label, className }: Options<T>) => {
  const index = options.findIndex((option) => option.value === value)
  return (
    <div className={clsx("relative grid auto-cols-fr grid-flow-col rounded-full bg-field p-1", className)} role="group" aria-label={label}>
      <span
        className="absolute inset-y-1 left-1 rounded-full bg-white shadow-lift transition-transform duration-250 ease-out"
        style={{ width: `calc((100% - 0.5rem) / ${options.length})`, transform: `translateX(${index * 100}%)` }}
        aria-hidden
      />
      {options.map(({ value: option, label: text, icon: Icon }) => (
        <button
          key={option}
          type="button"
          aria-pressed={option === value}
          onClick={() => onChange(option)}
          className="relative flex h-9 items-center justify-center gap-2 whitespace-nowrap rounded-full px-3 text-[15px] font-medium text-muted transition-colors hover:text-ink aria-pressed:text-ink sm:px-4"
        >
          {Icon && <Icon className="size-4.5" aria-hidden />}
          {text}
        </button>
      ))}
    </div>
  )
}

export const BackLink = ({ href, children }: { href: string; children: ReactNode }) => (
  <Link href={href} className="mb-5 inline-flex h-10 items-center gap-1.5 rounded-full bg-fill pl-3 pr-4.5 text-[15px] font-medium transition-colors hover:bg-press">
    <ChevronLeft className="size-4.5" />
    {children}
  </Link>
)

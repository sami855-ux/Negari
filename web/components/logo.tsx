import clsx from "clsx"

export const Mark = ({ className, single }: { className?: string; single?: boolean }) => (
  <svg viewBox="0 0 32 32" className={className} fill="none" aria-hidden>
    <g strokeWidth="4.5" strokeLinecap="round">
      <path d="M7 25V7" stroke={single ? "currentColor" : "var(--color-citizen)"} />
      <path d="M7 7l18 18" stroke={single ? "currentColor" : "var(--color-officer)"} />
      <path d="M25 25V7" stroke={single ? "currentColor" : "var(--color-worker)"} />
    </g>
    <circle cx="7" cy="25" r="4" fill={single ? "currentColor" : "var(--color-citizen)"} />
    <circle cx="25" cy="7" r="4" fill={single ? "currentColor" : "var(--color-worker)"} />
  </svg>
)

export const Logo = ({ className, single }: { className?: string; single?: boolean }) => (
  <span className={clsx("inline-flex items-center gap-2.5 text-[19px] font-semibold tracking-[-0.03em]", className)}>
    <Mark className="size-7" single={single} />
    Negari
  </span>
)

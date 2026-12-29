import clsx from "clsx"

/** A circle that draws itself, then its check. */
export const Done = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 48 48" className={clsx("shrink-0", className)} fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <circle cx="24" cy="24" r="21" pathLength={1} strokeDasharray="1" transform="rotate(-90 24 24)" className="animate-[draw_0.5s_ease-out_both]" />
    <path d="M15.5 24.8l5.8 5.8 11.4-12.2" pathLength={1} strokeDasharray="1" className="animate-[draw_0.28s_ease-out_0.42s_both]" />
  </svg>
)

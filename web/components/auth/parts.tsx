import type { ReactNode } from "react"

export const Heading = ({ title, children }: { title: string; children?: ReactNode }) => (
  <div className="mb-9">
    <h1 className="display text-[clamp(2.25rem,5vw,3rem)]">{title}</h1>
    {children && <p className="mt-4 text-lg leading-relaxed text-muted">{children}</p>}
  </div>
)

export const Note = ({ children, bad }: { children: ReactNode; bad?: boolean }) => (
  <p role={bad ? "alert" : "status"} className={`mb-6 animate-fade rounded-3xl px-5 py-4 ${bad ? "bg-danger-soft text-danger" : "bg-role-soft text-role-deep"}`}>
    {children}
  </p>
)

import type { ReactNode } from "react"

export const Heading = ({ title, children }: { title: string; children?: ReactNode }) => (
  <div className="mb-7">
    <h1 className="text-[28px] font-semibold leading-tight">{title}</h1>
    {children && <p className="mt-2 text-[15px] leading-relaxed text-muted">{children}</p>}
  </div>
)

export const Note = ({ children, bad }: { children: ReactNode; bad?: boolean }) => (
  <p
    role={bad ? "alert" : "status"}
    className={`mb-5 animate-fade rounded-lg px-3.5 py-3 text-sm ${bad ? "bg-danger-soft text-danger" : "bg-role-soft text-role-deep"}`}
  >
    {children}
  </p>
)

import Link from "next/link"
import type { ReactNode } from "react"
import { Logo } from "@/components/logo"
import { Trail } from "@/components/trail"
import type { TrailEvent } from "@/lib/types"

const at = (hour: number, day = 12) => new Date(2026, 9, day, hour).toISOString()

const example: TrailEvent[] = [
  { id: "1", type: "REPORTED", role: "CITIZEN", note: "The hole is in the right lane and cars swerve around it.", createdAt: at(8) },
  { id: "2", type: "VERIFIED", role: "OFFICER", createdAt: at(10) },
  { id: "3", type: "ASSIGNED", role: "OFFICER", createdAt: at(11) },
  { id: "4", type: "RESOLVED", role: "WORKER", note: "Filled and rolled. The lane is open again.", createdAt: at(15, 13) },
  { id: "5", type: "CONFIRMED", role: "CITIZEN", createdAt: at(18, 13) },
]

const AuthLayout = ({ children }: { children: ReactNode }) => (
  <div className="grid grid-cols-1 min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,30rem)]">
    <main className="flex flex-col px-5 py-6 sm:px-10">
      <Link href="/" className="self-start">
        <Logo />
      </Link>
      <div className="mx-auto flex w-full max-w-sm grow animate-rise flex-col justify-center py-12">{children}</div>
    </main>
    <aside className="hidden flex-col justify-center border-l border-line bg-card px-14 lg:flex">
      <p className="mb-8 text-sm text-muted">What a report looks like, from start to finish</p>
      <Trail events={example} />
    </aside>
  </div>
)

export default AuthLayout

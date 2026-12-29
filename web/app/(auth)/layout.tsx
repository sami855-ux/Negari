import Link from "next/link"
import type { ReactNode } from "react"
import { Street } from "@/components/landing/street"
import { Logo } from "@/components/logo"

const AuthLayout = ({ children }: { children: ReactNode }) => (
  <div className="grid min-h-dvh grid-cols-1 lg:grid-cols-2">
    <main className="flex flex-col px-5 py-6 sm:px-10">
      <Link href="/" className="self-start rounded-full">
        <Logo />
      </Link>
      <div className="mx-auto flex w-full max-w-md grow animate-rise flex-col justify-center py-12">{children}</div>
    </main>
    <aside className="sticky top-3 m-3 hidden h-[calc(100dvh-1.5rem)] overflow-hidden rounded-[2.25rem] bg-[linear-gradient(#06301f,#0a5636_48%,#1c8d5d_82%)] p-12 text-white lg:block">
      <p className="display text-[clamp(2.25rem,3.9vw,3.9rem)] !leading-[1.02]">
        Tell the city once. <br />
        Follow it until it&apos;s fixed.
      </p>
      <Street className="w-[max(150%,62rem)]" />
    </aside>
  </div>
)

export default AuthLayout

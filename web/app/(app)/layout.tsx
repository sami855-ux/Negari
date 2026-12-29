import { cookies } from "next/headers"
import type { ReactNode } from "react"
import { Live } from "@/components/shell/live"
import { Shell } from "@/components/shell/shell"
import { requireMe } from "@/lib/session"

const AppLayout = async ({ children }: { children: ReactNode }) => {
  const [me, store] = await Promise.all([requireMe(), cookies()])
  return (
    <Live me={me}>
      <Shell me={me} small={store.get("menu")?.value === "small"}>
        {children}
      </Shell>
    </Live>
  )
}

export default AppLayout

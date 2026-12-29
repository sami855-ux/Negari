import type { ReactNode } from "react"
import { Live } from "@/components/shell/live"
import { Shell } from "@/components/shell/shell"
import { requireMe } from "@/lib/session"

const AppLayout = async ({ children }: { children: ReactNode }) => {
  const me = await requireMe()
  return (
    <Live me={me}>
      <Shell me={me}>{children}</Shell>
    </Live>
  )
}

export default AppLayout

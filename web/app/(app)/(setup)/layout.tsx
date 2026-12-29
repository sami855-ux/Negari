import type { ReactNode } from "react"
import { SetupTabs } from "@/components/shell/setup-tabs"

const SetupLayout = ({ children }: { children: ReactNode }) => (
  <>
    <SetupTabs />
    {children}
  </>
)

export default SetupLayout

import type { Metadata, Viewport } from "next"
import type { ReactNode } from "react"
import { Providers } from "@/components/providers"
import "leaflet/dist/leaflet.css"
import "./globals.css"

export const metadata: Metadata = {
  title: { default: "Negari", template: "%s | Negari" },
  description: "Report a problem in your neighborhood and follow it until it is fixed.",
}

export const viewport: Viewport = { themeColor: "#f7f8f8" }

const RootLayout = ({ children }: { children: ReactNode }) => (
  <html lang="en">
    <body>
      <Providers>{children}</Providers>
    </body>
  </html>
)

export default RootLayout

import type { Metadata } from "next"
import { Logo } from "@/components/logo"
import { PartnerJob } from "@/components/partner/partner-job"

export const metadata: Metadata = { title: "A job for you", robots: { index: false, follow: false }, referrer: "no-referrer" }

const PartnerPage = async ({ params }: PageProps<"/partner/[token]">) => (
  <div data-shell="WORKER" className="mx-auto min-h-dvh max-w-5xl px-4 pb-16 sm:px-8">
    <header className="flex h-20 items-center">
      <Logo />
    </header>
    <PartnerJob token={(await params).token} />
  </div>
)

export default PartnerPage

import { Download } from "lucide-react"
import type { Metadata } from "next"
import Image from "next/image"
import { LinkButton, buttonStyle } from "@/components/ui/button"
import citizen from "@/public/screens/citizen.webp"

export const metadata: Metadata = { title: "Get the app", description: "Negari for Android, for residents and workers." }

const ANDROID = process.env.NEXT_PUBLIC_ANDROID_URL

const DownloadPage = () => (
  <main className="mx-auto grid grid-cols-1 max-w-[1200px] items-center gap-x-16 gap-y-12 px-5 pt-14 sm:px-8 lg:grid-cols-2 lg:pt-20">
    <div className="animate-rise pb-4 lg:pb-24">
      <h1 className="text-[clamp(2.5rem,5.5vw,4rem)] font-semibold leading-[1.04] !tracking-[-0.04em]">Negari in your pocket</h1>
      <p className="mt-5 max-w-[32rem] text-lg leading-relaxed text-muted">
        Take a photo, let the app find the place and send it, even without a connection. You get a message at every step. For residents and workers, in
        Amharic and English.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        {ANDROID && (
          <a href={ANDROID} className={buttonStyle({ size: "lg" })}>
            <Download className="size-4.5" />
            Download for Android
          </a>
        )}
        <LinkButton href="/signup" size="lg" look={ANDROID ? "plain" : "primary"}>
          Use it in your browser
        </LinkButton>
      </div>
      {!ANDROID && <p className="mt-5 text-[15px] text-muted">The app isn&apos;t in the store yet. The website works on every phone in the meantime.</p>}
    </div>
    <div className="overflow-hidden rounded-t-3xl bg-role-deep pt-14">
      <Image
        src={citizen}
        alt="The home screen of the Negari app"
        priority
        sizes="300px"
        className="mx-auto max-h-120 w-[18rem] animate-rise rounded-t-[1.75rem] border-x-[6px] border-t-[6px] border-black/60 object-cover object-top shadow-2xl"
      />
    </div>
  </main>
)

export default DownloadPage

import { BellRing, CloudUpload, Download, Languages, LocateFixed } from "lucide-react"
import type { Metadata } from "next"
import { Phone } from "@/components/landing/phone"
import { LinkButton, buttonStyle } from "@/components/ui/button"
import citizen from "@/public/screens/citizen.webp"
import worker from "@/public/screens/worker.webp"

export const metadata: Metadata = { title: "Get the app", description: "Negari for Android, for residents and workers." }

const ANDROID = process.env.NEXT_PUBLIC_ANDROID_URL
const POINTS = [
  [LocateFixed, "Finds the place by itself"],
  [CloudUpload, "Works without a connection and sends later"],
  [BellRing, "Tells you about every step"],
  [Languages, "In Amharic and English"],
] as const

const DownloadPage = () => (
  <main className="mx-auto max-w-[1240px] px-3 pb-8 pt-6 sm:px-5">
    <div className="grid grid-cols-1 overflow-hidden rounded-[2.25rem] bg-role-soft lg:min-h-[44rem] lg:grid-cols-2">
      <div className="flex animate-rise flex-col justify-center p-7 pt-14 sm:p-14">
        <h1 className="display text-[clamp(2.75rem,6vw,4.75rem)] text-role-deep">Negari in your pocket</h1>
        <p className="mt-5 max-w-[30rem] text-xl leading-relaxed text-role-deep/80">For residents who report and workers who fix. Take a photo, say what is wrong and send it.</p>
        <ul className="mt-9 space-y-4 text-lg font-medium text-role-deep">
          {POINTS.map(([Icon, text]) => (
            <li key={text} className="flex items-center gap-4">
              <Icon className="size-6 shrink-0 text-role" strokeWidth={1.75} aria-hidden />
              {text}
            </li>
          ))}
        </ul>
        <div className="mt-10 flex flex-wrap gap-3">
          {ANDROID && (
            <a href={ANDROID} className={buttonStyle({ size: "lg" })}>
              <Download className="size-5" />
              Download for Android
            </a>
          )}
          <LinkButton href="/signup" size="lg" look={ANDROID ? "white" : "primary"}>
            Use it in your browser
          </LinkButton>
        </div>
        {!ANDROID && <p className="mt-5 text-role-deep/80">The app isn&apos;t in the store yet. The website works on every phone in the meantime.</p>}
      </div>
      <div className="relative h-[30rem] lg:h-auto">
        <div className="absolute left-1/2 top-6 flex -translate-x-1/2 gap-5 lg:top-24">
          <Phone image={citizen} alt="The home screen of a resident" priority className="w-60 animate-rise lg:w-60 xl:w-66" />
          <Phone image={worker} alt="The tasks of a worker" priority className="mt-20 w-60 animate-rise max-sm:hidden [animation-delay:90ms] lg:w-60 xl:w-66" />
        </div>
      </div>
    </div>
  </main>
)

export default DownloadPage

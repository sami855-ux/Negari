import { AlarmClock, CloudUpload, EyeOff, Languages, type LucideIcon, RotateCcw, ThumbsUp } from "lucide-react"
import type { ReactNode } from "react"
import { AnyPhone } from "@/components/landing/any-phone"
import { Phone } from "@/components/landing/phone"
import { Sides } from "@/components/landing/sides"
import { Street } from "@/components/landing/street"
import { TrackForm } from "@/components/landing/track-form"
import { ReportMap } from "@/components/map"
import { PlanCard } from "@/components/plans/plan-card"
import { LinkButton } from "@/components/ui/button"
import { duration } from "@/lib/format"
import { getPublic } from "@/lib/session"
import type { Plan, Status } from "@/lib/types"
import citizen from "@/public/screens/citizen.webp"

type Stats = { resolved: number; open: number; regions: number; medianHours: number | null }
type Pin = { code: string; title: string; status: Status; category: string | null; latitude: number; longitude: number }

const DETAILS: [LucideIcon, string, string][] = [
  [CloudUpload, "No signal?", "The app keeps your report and sends it as soon as you are back online."],
  [ThumbsUp, "Already reported?", "You see open reports close by before you send, and can say you have the problem too."],
  [RotateCcw, "Not really fixed?", "Send it back. It returns to the same officer and worker with your reason."],
  [EyeOff, "Rather not give your name?", "Hide it. Nobody sees who sent the report, not even the officer."],
  [Languages, "አማርኛ or English?", "The app speaks both. You can switch at any time."],
  [AlarmClock, "What if nobody acts?", "Every report has a due time. When it passes, the officer and the administrators hear about it."],
]

const wide = "mx-auto max-w-[1240px] px-5 sm:px-8"
const Title = ({ children, className = "" }: { children: ReactNode; className?: string }) => (
  <h2 className={`display text-[clamp(2.25rem,5vw,3.75rem)] ${className}`}>{children}</h2>
)

const Figure = ({ value, label, color }: { value: string; label: string; color: string }) => (
  <div className="flex flex-col-reverse gap-1.5">
    <dt className="text-lg text-muted">{label}</dt>
    <dd className="display text-[clamp(2.5rem,5vw,4rem)]" style={{ color }}>
      {value}
    </dd>
  </div>
)

const HomePage = async () => {
  const [stats, pins, plans, config] = await Promise.all([
    getPublic<Stats>("/stats"),
    getPublic<Pin[]>("/reports"),
    getPublic<Plan[]>("/plans"),
    getPublic<{ smsNumber: string | null; telegramBot: string | null }>("/config"),
  ])
  return (
    <main className="space-y-24 pb-10 lg:space-y-36">
      <section className="relative mx-3 -mt-20 flex h-[calc(100dvh-1.5rem)] max-h-[66rem] min-h-[max(43rem,calc(31.5rem+22.5vw))] flex-col items-center overflow-hidden rounded-[2.25rem] bg-[linear-gradient(#06301f,#0a5636_48%,#1c8d5d_82%)] px-5 pt-[clamp(7.25rem,16.5vh,9.5rem)] text-center text-white">
        <div className="relative z-10 flex animate-rise flex-col items-center">
          <h1 className="display text-[clamp(2.6rem,min(6.3vw,10vh),5.6rem)] !leading-[0.98]">
            Tell the city once. <br className="hidden md:block" />
            Follow it until it&apos;s fixed.
          </h1>
          <p className="mt-5 max-w-[36rem] text-lg leading-relaxed text-white/85 sm:text-xl">Negari takes your report to the person who can fix it, and shows you every step on the way.</p>
          <div className="mt-7 flex flex-wrap justify-center gap-2.5">
            <LinkButton href="/signup" size="lg" look="white">
              Report a problem
            </LinkButton>
            <LinkButton href="/download" size="lg" className="!bg-white/15 hover:!bg-white/25">
              Get the app
            </LinkButton>
          </div>
        </div>
        <Street />
      </section>

      <section id="roles" className={wide}>
        <Title className="mb-10 max-w-[14ch] lg:mb-14">One report, seen from four sides</Title>
        <Sides />
      </section>

      {config && <AnyPhone {...config} />}

      {stats && pins && pins.length > 0 && (
        <section id="map" className={wide}>
          <div className="mb-10 flex flex-wrap items-end justify-between gap-x-16 gap-y-8 lg:mb-12">
            <Title className="max-w-[12ch]">Happening right now</Title>
            <dl className="flex flex-wrap gap-x-14 gap-y-6">
              <Figure value={stats.open.toLocaleString("en")} label="open" color="var(--color-officer)" />
              <Figure value={stats.resolved.toLocaleString("en")} label="fixed so far" color="var(--color-citizen)" />
              {stats.medianHours !== null && <Figure value={duration(stats.medianHours)} label="usual time to fix" color="var(--color-ink)" />}
            </dl>
          </div>
          <div className="h-[34rem] max-h-[80dvh]">
            <ReportMap className="!rounded-[2.25rem]" scroll={false} plans={plans ?? []} points={pins.map(({ code, category, ...pin }) => ({ key: code, note: category, href: `/track?code=${code}`, ...pin }))} />
          </div>
          {Boolean(plans?.length) && (
            <div className="mt-14">
              <h3 className="mb-6 text-[clamp(1.6rem,3vw,2.2rem)] font-semibold tracking-[-0.03em]">Planned work</h3>
              <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {plans!.slice(0, 3).map((plan) => (
                  <li key={plan.id} className="rounded-4xl bg-fill p-6">
                    <PlanCard plan={plan} />
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      <section className={wide}>
        <Title className="mb-10 max-w-[14ch] lg:mb-14">Made for how things really go</Title>
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {DETAILS.map(([Icon, question, answer]) => (
            <div key={question} className="rounded-4xl bg-fill p-7 sm:p-8">
              <Icon className="size-8 text-role" strokeWidth={1.75} aria-hidden />
              <dt className="mt-10 text-[22px] font-semibold tracking-[-0.025em]">{question}</dt>
              <dd className="mt-2 text-[17px] leading-relaxed text-muted">{answer}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className={`${wide} text-center`}>
        <p lang="am" className="text-[clamp(5rem,17vw,13rem)] font-semibold leading-none text-role">
          ነጋሪ
        </p>
        <p className="display mt-6 text-[clamp(1.6rem,3.4vw,2.5rem)] !leading-tight">Negari is Amharic for the one who tells.</p>
      </section>

      <section className={`${wide} grid grid-cols-1 gap-4 lg:grid-cols-12`}>
        <div className="relative flex min-h-[21rem] overflow-hidden rounded-[2.25rem] bg-role text-white lg:col-span-8 lg:min-h-[30rem]">
          <div className="relative z-10 flex max-w-[27rem] flex-col items-start justify-between gap-10 p-8 sm:max-w-[55%] sm:p-11">
            <Title>What needs fixing on your street?</Title>
            <LinkButton href="/signup" size="lg" look="white">
              Report a problem
            </LinkButton>
          </div>
          <div className="absolute right-[7%] top-14 hidden sm:block" aria-hidden>
            <Phone image={citizen} alt="" className="w-64" />
          </div>
        </div>
        <div className="panel flex flex-col justify-between gap-10 !rounded-[2.25rem] p-8 sm:p-10 lg:col-span-4">
          <div>
            <h2 className="display text-[2.1rem] !leading-[1.08]">Already sent one?</h2>
            <p className="mt-3 text-lg leading-relaxed text-muted">Every report has a code. Enter it to see how far it is, no account needed.</p>
          </div>
          <TrackForm />
        </div>
      </section>
    </main>
  )
}

export default HomePage

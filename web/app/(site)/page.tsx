import { ReportMap } from "@/components/map"
import { ExampleReport } from "@/components/landing/example"
import { Roles } from "@/components/landing/roles"
import { TrackForm } from "@/components/landing/track-form"
import { LinkButton } from "@/components/ui/button"
import { duration } from "@/lib/format"
import { getPublic } from "@/lib/session"
import type { Status } from "@/lib/types"

type Stats = { resolved: number; open: number; regions: number; medianHours: number | null }
type Pin = { code: string; title: string; status: Status; category: string | null; latitude: number; longitude: number }

const DETAILS = [
  ["No signal?", "The app keeps your report and sends it as soon as you are back online."],
  ["Already reported?", "You see open reports close by before you send, and can say you have the problem too."],
  ["Not really fixed?", "Send it back. It returns to the same officer and worker with your reason."],
  ["Rather not give your name?", "Hide it. Nobody sees who sent the report, not even the officer."],
  ["አማርኛ or English?", "The app speaks both. You can switch at any time."],
  ["What if nobody acts?", "Every report has a due time. When it passes, the officer and the administrators hear about it."],
]

const HomePage = async () => {
  const [stats, pins] = await Promise.all([getPublic<Stats>("/stats"), getPublic<Pin[]>("/reports")])
  return (
    <main>
      <section className="mx-auto grid grid-cols-1 max-w-[1200px] items-center gap-x-16 gap-y-14 px-5 pb-20 pt-14 sm:px-8 lg:grid-cols-[minmax(0,1fr)_27rem] lg:pb-28 lg:pt-20">
        <div className="animate-rise">
          <h1 className="text-[clamp(2.75rem,6.4vw,4.75rem)] font-semibold leading-[1.02] !tracking-[-0.045em]">
            Tell the city once. Follow it until it&apos;s fixed.
          </h1>
          <p className="mt-6 max-w-[34rem] text-lg leading-relaxed text-muted sm:text-xl sm:leading-relaxed">
            A pothole, a dark street, a blocked drain. Negari takes it to the person who can fix it and shows you every step on the way.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <LinkButton href="/signup" size="lg">
              Report a problem
            </LinkButton>
            <LinkButton href="/download" size="lg" look="plain">
              Get the app
            </LinkButton>
          </div>
          <TrackForm className="mt-10" />
          <p className="mt-10 text-[15px] text-muted">
            <span lang="am" className="font-medium text-ink">
              ነጋሪ
            </span>{" "}
            is Amharic for the one who tells.
          </p>
        </div>
        <ExampleReport />
      </section>

      <section id="roles" className="scroll-mt-16 border-t border-line bg-card">
        <div className="mx-auto max-w-[1200px] px-5 py-20 sm:px-8 lg:py-28">
          <h2 className="mb-9 max-w-[18ch] text-[clamp(2rem,4vw,3rem)] font-semibold leading-[1.08] !tracking-[-0.035em]">
            One report, seen from four sides
          </h2>
          <Roles />
        </div>
      </section>

      {stats && pins && pins.length > 0 && (
        <section id="map" className="scroll-mt-16">
          <div className="mx-auto max-w-[1200px] px-5 py-20 sm:px-8 lg:py-28">
            <h2 className="mb-9 max-w-[26ch] text-[clamp(2rem,4vw,3rem)] font-semibold leading-[1.12] !tracking-[-0.035em]">
              <span className="text-officer">{stats.open.toLocaleString("en")} open</span> right now.{" "}
              <span className="text-citizen">{stats.resolved.toLocaleString("en")} fixed</span> so far
              {stats.medianHours !== null && <>, half of them within {duration(stats.medianHours).toLowerCase()}</>}.
            </h2>
            <div className="card h-[30rem] overflow-hidden">
              <ReportMap
                className="!rounded-none"
                scroll={false}
                points={pins.map(({ code, category, ...pin }) => ({ key: code, note: category, href: `/track?code=${code}`, ...pin }))}
              />
            </div>
          </div>
        </section>
      )}

      <section className="border-t border-line bg-card">
        <div className="mx-auto grid grid-cols-1 max-w-[1200px] gap-x-16 gap-y-10 px-5 py-20 sm:px-8 lg:grid-cols-[20rem_minmax(0,1fr)] lg:py-28">
          <h2 className="text-[clamp(2rem,4vw,3rem)] font-semibold leading-[1.08] !tracking-[-0.035em]">Made for how things really go</h2>
          <dl className="grid grid-cols-1 gap-x-12 sm:grid-cols-2">
            {DETAILS.map(([question, answer]) => (
              <div key={question} className="border-t border-line py-6">
                <dt className="text-lg font-semibold">{question}</dt>
                <dd className="mt-1.5 leading-relaxed text-muted">{answer}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="bg-role-deep text-white">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-end justify-between gap-8 px-5 py-16 sm:px-8 lg:py-24">
          <h2 className="max-w-[16ch] text-[clamp(2.25rem,5vw,3.75rem)] font-semibold leading-[1.04] !tracking-[-0.04em]">What needs fixing on your street?</h2>
          <LinkButton href="/signup" size="lg" className="!bg-white !text-role-deep hover:!bg-white/90 focus-visible:!outline-white">
            Report a problem
          </LinkButton>
        </div>
      </section>
    </main>
  )
}

export default HomePage

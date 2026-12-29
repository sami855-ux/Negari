"use client"

import clsx from "clsx"
import { Check, LocateFixed, MapPin, ThumbsUp } from "lucide-react"
import { type FormEvent, useRef, useState } from "react"
import { toast } from "sonner"
import { PlacePicker } from "@/components/map"
import type { Spot } from "@/components/map/base"
import { Ring } from "@/components/ring"
import { PlanCard } from "@/components/plans/plan-card"
import { PageHeader } from "@/components/ui/bits"
import { Button } from "@/components/ui/button"
import { Input, Switch, Textarea } from "@/components/ui/field"
import { query, toForm } from "@/lib/api"
import { distance, titleOf } from "@/lib/format"
import { useGet, useSend } from "@/lib/hooks"
import type { Category, Plan, Report } from "@/lib/types"
import { CategoryMark } from "./category-mark"
import { Emergency, type EmergencyNumber } from "./emergency"
import { PhotoPicker } from "./photos"
import { Sent } from "./sent"

const Nearby = ({ report }: { report: Report }) => {
  const { send, isPending } = useSend({ done: "Added. Thank you for saying so.", refresh: ["/reports/nearby", "/reports/feed"] })
  return (
    <li className="flex items-center gap-4">
      <Ring report={report} />
      <div className="min-w-0 grow">
        <p className="truncate font-semibold">{report.title}</p>
        <p className="text-[15px] text-muted">{distance(report.distance!)} away</p>
      </div>
      <Button look="white" size="sm" busy={isPending} disabled={report.isSupported} onClick={() => send({ path: `/reports/${report.id}/support`, method: "PUT" })}>
        {report.isSupported ? <Check className="size-4" /> : !isPending && <ThumbsUp className="size-4" />}
        {report.isSupported ? "Added" : "Me too"}
      </Button>
    </li>
  )
}

export const NewReport = () => {
  const words = useRef<HTMLTextAreaElement>(null)
  const map = useRef<HTMLDivElement>(null)
  const categories = useGet<Category[]>("/categories")
  const config = useGet<{ allowAnonymous: boolean; emergencyNumbers: EmergencyNumber[] }>("/public/config")
  const [spot, setSpot] = useState<Spot | null>(null)
  const [categoryId, setCategoryId] = useState("")
  const [photos, setPhotos] = useState<File[]>([])
  const [video, setVideo] = useState<File[]>([])
  const [isUrgent, setIsUrgent] = useState(false)
  const [isAnonymous, setIsAnonymous] = useState(false)
  const [locating, setLocating] = useState(false)
  const [missing, setMissing] = useState<{ text?: boolean; place?: boolean }>({})

  const place = spot && { latitude: spot.latitude.toFixed(6), longitude: spot.longitude.toFixed(6) }
  const nearby = useGet<Report[]>(place ? `/reports/nearby${query({ ...place, categoryId })}` : null, { keep: true })
  const plans = useGet<Plan[]>(place ? `/public/plans${query(place)}` : null, { keep: true })
  const { send, isPending, fields, data: sent } = useSend<Report>({ refresh: ["/reports?"] })

  const mark = (next: Spot) => {
    setSpot(next)
    setMissing((now) => ({ ...now, place: false }))
  }
  const locate = () => {
    if (!navigator.geolocation) return toast.error("This browser can't share your location. Tap the map instead.")
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        mark({ latitude: coords.latitude, longitude: coords.longitude })
        setLocating(false)
      },
      () => {
        toast.error("Your location isn't available. Tap the map to mark the place.")
        setLocating(false)
      },
      { enableHighAccuracy: true, timeout: 12_000 }
    )
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const values = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>
    const text = values.text.trim()
    const gaps = { text: text.length < 10, place: !place }
    setMissing(gaps)
    if (gaps.text) return words.current?.focus()
    if (gaps.place) return map.current?.scrollIntoView({ block: "center", behavior: "smooth" })
    send({
      path: "/reports",
      body: toForm({ title: titleOf(text), description: text, address: values.address, ...place, categoryId, isUrgent, isAnonymous }, { images: photos, video }),
    })
  }

  if (sent) return <Sent report={sent} />
  return (
    <form onSubmit={submit} noValidate className="grid grid-cols-1 gap-x-16 gap-y-10 lg:grid-cols-2">
      <div className="space-y-9">
        <div className="-mb-2">
          <PageHeader title="Report a problem" />
        </div>
        <Textarea
          ref={words}
          label="What is wrong?"
          name="text"
          placeholder="Deep pothole near the bus stop. Cars swerve around it."
          rows={5}
          maxLength={2000}
          className="!rounded-3xl !px-5 !py-4 !text-lg"
          onChange={() => missing.text && setMissing({ ...missing, text: false })}
          error={missing.text ? "Say in a sentence or two what is wrong" : (fields.description ?? fields.title)}
        />
        <PhotoPicker label="Photos and video" hint="Up to 5 photos and a short video. You can drop them here too." files={photos} onChange={setPhotos} video={video} onVideo={setVideo} />
        <fieldset>
          <legend className="mb-2 text-[15px] font-medium">What kind of problem? (optional)</legend>
          <div className="flex flex-wrap gap-2">
            {categories.data?.map((category) => (
              <button
                key={category.id}
                type="button"
                aria-pressed={categoryId === category.id}
                onClick={() => setCategoryId(categoryId === category.id ? "" : category.id)}
                className="flex h-12 items-center gap-1 rounded-full bg-field pl-1 pr-5 font-medium transition-colors hover:bg-press aria-pressed:bg-role aria-pressed:text-white"
              >
                <CategoryMark category={category} className="!size-10 !bg-transparent" />
                {category.name}
              </button>
            ))}
          </div>
        </fieldset>
        <div className="space-y-5">
          <Switch label="Someone could get hurt" hint="Whoever is on call hears about it at once" checked={isUrgent} onChange={setIsUrgent} />
          {isUrgent && <Emergency numbers={config.data?.emergencyNumbers} />}
          {config.data?.allowAnonymous && (
            <Switch label="Hide my name" hint="Nobody else sees who sent this, not even the officer" checked={isAnonymous} onChange={setIsAnonymous} />
          )}
        </div>
      </div>

      <div className="space-y-6 lg:sticky lg:top-24 lg:self-start">
        <section aria-label="Where is it?">
          <div ref={map} className={clsx("relative h-80 rounded-3xl transition-shadow lg:h-[46dvh] lg:min-h-80", missing.place && "shadow-[0_0_0_3px_var(--color-danger)]")}>
            <PlacePicker value={spot} onChange={mark} />
            <Button look="white" onClick={locate} busy={locating} className="!absolute bottom-4 left-4 !text-ink shadow-float">
              {!locating && <LocateFixed className="size-4.5 text-role" />}
              Use my location
            </Button>
          </div>
          <p className={clsx("mt-3 flex items-center gap-2 text-[15px]", missing.place ? "text-danger" : "text-muted")} role={missing.place ? "alert" : undefined}>
            <MapPin className="size-4.5 shrink-0" aria-hidden />
            {missing.place ? "Mark the place on the map" : spot ? "Drag the pin to adjust it" : "Tap the map where the problem is"}
          </p>
        </section>
        <Input label="Street or landmark (optional)" name="address" placeholder="Next to Edna Mall" maxLength={200} />
        {place && Boolean(plans.data?.length) && (
          <section className="animate-rise rounded-[1.75rem] bg-warn-soft p-5 sm:p-6">
            <h2 className="mb-5 text-lg font-semibold">Work is planned here</h2>
            <ul className="space-y-5">
              {plans.data!.map((plan) => (
                <li key={plan.id}>
                  <PlanCard plan={plan} />
                  {plan.description && <p className="mt-2 pl-20 text-[15px] leading-relaxed">{plan.description}</p>}
                </li>
              ))}
            </ul>
          </section>
        )}
        {Boolean(nearby.data?.length) && (
          <section className="animate-rise rounded-[1.75rem] bg-role-soft p-5 sm:p-6">
            <h2 className="text-lg font-semibold">Is it one of these?</h2>
            <p className="mt-1 text-[15px] text-role-deep">Adding your voice helps more than a second report.</p>
            <ul className="mt-5 space-y-4">
              {nearby.data!.slice(0, 4).map((found) => (
                <Nearby key={found.id} report={found} />
              ))}
            </ul>
          </section>
        )}
        <Button type="submit" size="lg" busy={isPending} className="w-full">
          Send report
        </Button>
      </div>
    </form>
  )
}

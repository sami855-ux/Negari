"use client"

import { LocateFixed, ThumbsUp } from "lucide-react"
import { useRouter } from "next/navigation"
import { type FormEvent, useState } from "react"
import { toast } from "sonner"
import { PlacePicker } from "@/components/map"
import type { Spot } from "@/components/map/base"
import { BackLink, PageHeader } from "@/components/ui/bits"
import { Button } from "@/components/ui/button"
import { Input, Switch, Textarea } from "@/components/ui/field"
import { query, toForm } from "@/lib/api"
import { distance } from "@/lib/format"
import { useGet, useSend } from "@/lib/hooks"
import type { Category, Report } from "@/lib/types"
import { CategoryMark } from "./category-mark"
import { PhotoPicker } from "./photos"

const Section = ({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) => (
  <section className="grid grid-cols-1 gap-x-10 gap-y-4 border-t border-line py-7 first:border-0 first:pt-0 md:grid-cols-[13rem_minmax(0,1fr)]">
    <div>
      <h2 className="font-semibold">{title}</h2>
      {hint && <p className="mt-1 text-sm leading-relaxed text-muted">{hint}</p>}
    </div>
    <div className="space-y-4">{children}</div>
  </section>
)

export const NewReport = () => {
  const router = useRouter()
  const categories = useGet<Category[]>("/categories")
  const config = useGet<{ allowAnonymous: boolean }>("/public/config")
  const [spot, setSpot] = useState<Spot | null>(null)
  const [categoryId, setCategoryId] = useState("")
  const [photos, setPhotos] = useState<File[]>([])
  const [video, setVideo] = useState<File[]>([])
  const [isUrgent, setIsUrgent] = useState(false)
  const [isAnonymous, setIsAnonymous] = useState(false)
  const [locating, setLocating] = useState(false)
  const [missing, setMissing] = useState(false)

  const place = spot && { latitude: spot.latitude.toFixed(6), longitude: spot.longitude.toFixed(6) }
  const nearby = useGet<Report[]>(place ? `/reports/nearby${query({ ...place, categoryId })}` : null)
  const report = useSend<Report>({
    done: "Thank you. An officer will look at it.",
    onDone: ({ id }) => router.push(`/reports/${id}`),
    refresh: ["/reports?"],
  })
  const support = useSend({ done: "Added. You will find it under Around you.", refresh: ["/reports"] })

  const locate = () => {
    if (!navigator.geolocation) return toast.error("This browser can't share your location. Tap the map instead.")
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setSpot({ latitude: coords.latitude, longitude: coords.longitude })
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
    if (!place) {
      setMissing(true)
      return toast.error("Mark the place on the map")
    }
    const values = Object.fromEntries(new FormData(event.currentTarget))
    report.send({
      path: "/reports",
      body: toForm({ title: values.title, description: values.description, address: values.address, ...place, categoryId, isUrgent, isAnonymous }, { images: photos, video }),
    })
  }

  return (
    <>
      <BackLink href="/reports">My reports</BackLink>
      <PageHeader title="Report a problem" />
      <form onSubmit={submit} className="card p-5 sm:p-8">
        <Section title="What is wrong?">
          <Input label="Title" name="title" placeholder="Deep pothole near the bus stop" maxLength={120} required error={report.fields.title} />
          <Textarea label="Description" name="description" placeholder="What do you see, and who does it affect?" required error={report.fields.description} />
          <PhotoPicker
            label="Photos and video"
            hint="Up to 5 photos and a short video. They help the officer decide faster."
            files={photos}
            onChange={setPhotos}
            video={video}
            onVideo={setVideo}
          />
        </Section>

        <Section title="Where is it?" hint="Use your location or tap the map. Drag the pin to adjust it.">
          <Button look="plain" onClick={locate} busy={locating}>
            {!locating && <LocateFixed className="size-4" />}
            Use my location
          </Button>
          <div className={`h-72 rounded-xl ${missing && !spot ? "outline-2 outline-danger" : ""}`}>
            <PlacePicker value={spot} onChange={setSpot} />
          </div>
          <Input label="Street or landmark (optional)" name="address" placeholder="Next to Edna Mall" maxLength={200} />
        </Section>

        <Section title="What kind of problem?" hint="Not sure? Skip it and we will sort it for you.">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Category">
            {categories.data?.map((category) => (
              <button
                key={category.id}
                type="button"
                aria-pressed={categoryId === category.id}
                onClick={() => setCategoryId(categoryId === category.id ? "" : category.id)}
                className="flex items-center gap-2 rounded-lg border border-line py-1.5 pl-1.5 pr-3.5 text-[15px] transition-colors hover:bg-wash aria-pressed:border-role aria-pressed:bg-role-soft aria-pressed:font-medium"
              >
                <CategoryMark category={category} className="!size-8" />
                {category.name}
              </button>
            ))}
          </div>
        </Section>

        {Boolean(nearby.data?.length) && (
          <Section title="Is it one of these?" hint="Neighbors already reported these close by. Adding your voice helps more than a second report.">
            <ul className="animate-rise divide-y divide-line rounded-xl border border-line">
              {nearby.data!.map((found) => (
                <li key={found.id} className="flex items-center gap-3 p-3">
                  <CategoryMark category={found.category} />
                  <div className="min-w-0 grow">
                    <p className="truncate font-medium">{found.title}</p>
                    <p className="text-[13px] text-muted">{distance(found.distance!)} away</p>
                  </div>
                  <Button look="plain" size="sm" disabled={found.isSupported} onClick={() => support.send({ path: `/reports/${found.id}/support`, method: "PUT" })}>
                    <ThumbsUp className="size-4" />
                    {found.isSupported ? "Added" : "Me too"}
                  </Button>
                </li>
              ))}
            </ul>
          </Section>
        )}

        <Section title="Anything else?">
          <Switch label="Someone could get hurt" hint="This moves the report up the list" checked={isUrgent} onChange={setIsUrgent} />
          {config.data?.allowAnonymous && (
            <Switch label="Hide my name" hint="Nobody else sees who sent this, not even the officer" checked={isAnonymous} onChange={setIsAnonymous} />
          )}
        </Section>

        <div className="flex justify-end border-t border-line pt-6">
          <Button type="submit" size="lg" busy={report.isPending} className="w-full sm:w-auto">
            Send report
          </Button>
        </div>
      </form>
    </>
  )
}

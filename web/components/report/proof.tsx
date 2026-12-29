import clsx from "clsx"
import { LocateFixed, LocateOff, MapPinCheck, MapPinOff } from "lucide-react"
import { useEffect } from "react"
import { dateTime, distance } from "@/lib/format"
import { type Position, useGet, usePosition } from "@/lib/hooks"
import type { Report } from "@/lib/types"

const metersBetween = (one: { latitude: number; longitude: number }, other: { latitude: number; longitude: number }) => {
  const rad = Math.PI / 180
  const a =
    Math.sin(((other.latitude - one.latitude) * rad) / 2) ** 2 +
    Math.cos(one.latitude * rad) * Math.cos(other.latitude * rad) * Math.sin(((other.longitude - one.longitude) * rad) / 2) ** 2
  return Math.round(12_742_000 * Math.asin(Math.sqrt(a)))
}

/** Says where the finished work was photographed. */
export const ProofTag = ({ proof }: { proof: NonNullable<Report["proof"]> }) => {
  const isAt = proof.place === "AT" && !proof.isOld
  const Icon = isAt ? MapPinCheck : MapPinOff
  const text = proof.isOld
    ? `The photo is older than the work${proof.takenAt ? `, from ${dateTime(proof.takenAt)}` : ""}`
    : proof.place === "AT"
      ? "Photo taken at the place"
      : proof.place === "FAR"
        ? `Photo taken ${distance(proof.distance ?? 0)} away`
        : "The photo doesn't say where it was taken"
  return (
    <p className={clsx("inline-flex items-center gap-2 rounded-full px-4 py-2 text-[15px] font-medium", isAt ? "bg-[#e6f3ec] text-[#0a4a30]" : proof.place === "UNKNOWN" && !proof.isOld ? "bg-fill text-muted" : "bg-warn-soft text-warn")}>
      <Icon className="size-4.5 shrink-0" aria-hidden />
      {text}
    </p>
  )
}

/** Shows the worker what the office will see, before they send the photo. */
export const Here = ({ report, onFound }: { report: { location: { latitude: number; longitude: number } }; onFound: (position: Position) => void }) => {
  const { position, state, locate } = usePosition(true)
  useEffect(() => {
    if (position) onFound(position)
  }, [position, onFound])
  const { data: config } = useGet<{ proofRadius: number }>("/public/config")
  const away = position && metersBetween(position, report.location)
  const isNear = away !== null && away - Math.min(position!.accuracy, 200) <= (config?.proofRadius ?? 200)
  const Icon = state === "failed" ? LocateOff : state === "found" && isNear ? MapPinCheck : LocateFixed
  return (
    <p className={clsx("flex items-center gap-3 rounded-3xl px-5 py-4 text-[15px]", state === "found" && isNear ? "bg-[#e6f3ec] text-[#0a4a30]" : state === "looking" || state === "idle" ? "bg-fill text-muted" : "bg-warn-soft text-warn")} role="status">
      <Icon className={clsx("size-5 shrink-0", state === "looking" && "animate-pulse")} aria-hidden />
      <span className="grow">
        {state === "failed"
          ? "Your location is off, so the photo can't show that it was taken here."
          : away === null
            ? "Checking where you are"
            : isNear
              ? "You are at the place"
              : `You are ${distance(away)} from the place`}
      </span>
      {state === "failed" && (
        <button type="button" onClick={() => locate()} className="shrink-0 font-semibold underline-offset-2 hover:underline">
          Try again
        </button>
      )}
    </p>
  )
}

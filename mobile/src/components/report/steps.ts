import { router } from "expo-router"
import { useState } from "react"
import { useRefresh, useSend } from "@/lib/hooks"
import { type Key, explain, useText } from "@/lib/i18n"
import { post, useOutbox } from "@/lib/outbox"
import type { Me, Photo, Report, Step } from "@/lib/types"
import { toast } from "../toast"

const DIRECT = ["answer-alert", "resume", "start"] as const
type DirectStep = (typeof DIRECT)[number]
export type FormAction = Exclude<Step, DirectStep>
const isDirect = (step: Step): step is DirectStep => (DIRECT as readonly Step[]).includes(step)

const ORDER: Step[] = [
  "answer-alert",
  "confirm",
  "verify",
  "resume",
  "start",
  "resolve",
  "provide-info",
  "assign",
  "progress",
  "hold",
  "request-info",
  "reassign",
  "hand-back",
  "reopen",
  "reject",
]
export const stepsOf = (report: Report) => ORDER.filter((step) => report.actions?.includes(step))

export const stepName = (step: Step, report: Report): Key => {
  if (step === "assign" && report.worker) return "do.assign.change"
  if (step === "reopen" && !report.isMine) return "do.reopen.staff"
  return `do.${step}`
}

/** The one thing this person should do now. Staff may do more, but then the report waits for someone else. */
export const mainStep = (report: Report, { role }: Me): Step | undefined => {
  const steps = stepsOf(report)
  if (role === "CITIZEN" || role === "WORKER" || steps[0] === "answer-alert") return steps[0]
  if (steps.includes("verify")) return "verify"
  if (steps.includes("assign") && !report.worker && !report.partner && !report.hold) return "assign"
}

export const nextLine = (report: Report, me: Me): Key => {
  const main = mainStep(report, me)
  if (main === "confirm" || main === "start" || main === "resolve" || main === "assign") return `next.${main}`
  if (main === "provide-info") return "next.details"
  if (main === "verify" && report.status === "PENDING") return "next.verify"
  if (report.status === "VERIFIED" && report.worker) return "next.ASSIGNED"
  if (report.status === "RESOLVED" && report.confirmedAt) return "next.CONFIRMED"
  return `next.${report.status}`
}

type Given = { values?: Record<string, unknown>; photos?: Photo[] }

/** Sends a step, or keeps it on the phone until there is a connection. */
export const useStep = (report: Pick<Report, "id" | "title"> | undefined) => {
  const { t } = useText()
  const refresh = useRefresh()
  const [isBusy, setIsBusy] = useState(false)

  const take = async (step: Step, { values = {}, photos = [] }: Given = {}) => {
    if (!report || isBusy) return false
    setIsBusy(true)
    try {
      const path = `/reports/${report.id}/${step === "cost" ? "costs" : step}`
      const sent = await post<Report>({ path, step, title: report.title, reportId: report.id, values, photos })
      if (sent) toast.success(t(`do.${step}.done`))
      else toast.info(t("offline.title"), { hint: t("offline.kept") })
      await refresh("/reports")
      return true
    } catch (error) {
      toast.error(explain(error))
      refresh("/reports")
      return false
    } finally {
      setIsBusy(false)
    }
  }
  return { take, isBusy }
}

/** This never waits in the outbox. An answer that arrives an hour later would tell everyone the wrong thing. */
export const useAnswer = (reportId: string) => {
  const { t } = useText()
  const { send, isPending } = useSend({ done: t("do.answer-alert.done"), refresh: ["/reports"] })
  return { answer: () => send({ path: `/reports/${reportId}/answer-alert` }), isPending }
}

export const useGo = (report: Report) => {
  const { take, isBusy } = useStep(report)
  const { answer, isPending } = useAnswer(report.id)
  const go = (step: Step) => {
    if (step === "answer-alert") answer()
    else if (isDirect(step)) take(step)
    else router.push({ pathname: "/report/[id]/[action]", params: { id: report.id, action: step } })
  }
  return { go, isBusy: isBusy || isPending }
}

export const useWaiting = (reportId: string | undefined) => useOutbox().items.some((item) => item.reportId === reportId)

import { useState } from "react"
import { useRefresh } from "@/lib/hooks"
import { type Key, explain, useText } from "@/lib/i18n"
import { post, useOutbox } from "@/lib/outbox"
import type { Action, Me, Photo, Report } from "@/lib/types"
import { toast } from "../toast"

export type FormAction = Exclude<Action, "reassign" | "edit" | "delete" | "withdraw" | "support" | "start">
export type Step = FormAction | "start"

const ORDER: Step[] = ["confirm", "verify", "start", "resolve", "provide-info", "assign", "progress", "request-info", "reopen", "reject"]
export const stepsOf = (report: Report) => ORDER.filter((step) => report.actions?.includes(step))

export const stepName = (step: Step, report: Report): Key => {
  if (step === "assign" && report.worker) return "do.assign.change"
  if (step === "reopen" && !report.isMine) return "do.reopen.staff"
  return `do.${step}`
}

/** The one thing this person should do now. Staff may do more, but then the report waits for someone else. */
export const mainStep = (report: Report, { role }: Me): Step | undefined => {
  const steps = stepsOf(report)
  if (role === "CITIZEN" || role === "WORKER") return steps[0]
  if (steps.includes("verify")) return "verify"
  if (steps.includes("assign") && !report.worker) return "assign"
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
      const sent = await post<Report>({ path: `/reports/${report.id}/${step}`, step, title: report.title, reportId: report.id, values, photos })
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

export const useWaiting = (reportId: string | undefined) => useOutbox().items.some((item) => item.reportId === reportId)

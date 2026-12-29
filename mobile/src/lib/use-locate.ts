import { useState } from "react"
import { toast } from "@/components/toast"
import { t } from "./i18n"
import { LocationError, findMe } from "./location"
import type { Position } from "./types"

export const useLocate = (onFound: (spot: Position) => void) => {
  const [isFinding, setIsFinding] = useState(false)
  /** Quiet when nobody asked for it, so a refused permission is no problem to report. */
  const locate = async ({ quiet = false } = {}) => {
    setIsFinding(true)
    try {
      onFound(await findMe())
    } catch (error) {
      if (!quiet) toast.info(t(error instanceof LocationError ? error.text : "location.failed"))
    } finally {
      setIsFinding(false)
    }
  }
  return { locate, isFinding }
}

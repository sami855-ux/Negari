import { useState } from "react"
import { toast } from "@/components/toast"
import { t } from "./i18n"
import { LocationError, findMe } from "./location"
import type { Spot } from "./types"

export const useLocate = (onFound: (spot: Spot) => void) => {
  const [isFinding, setIsFinding] = useState(false)
  const locate = async () => {
    setIsFinding(true)
    try {
      onFound(await findMe())
    } catch (error) {
      toast.info(t(error instanceof LocationError ? error.text : "location.failed"))
    } finally {
      setIsFinding(false)
    }
  }
  return { locate, isFinding }
}

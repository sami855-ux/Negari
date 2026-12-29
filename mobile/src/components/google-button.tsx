import { GoogleSignin, isErrorWithCode, isSuccessResponse, statusCodes } from "@react-native-google-signin/google-signin"
import { useState } from "react"
import { Platform } from "react-native"
import { api } from "@/lib/api"
import { useConfig } from "@/lib/hooks"
import { explain, useText } from "@/lib/i18n"
import { useSession } from "@/lib/session"
import type { Me } from "@/lib/types"
import { Button } from "./button"
import { toast } from "./toast"

export const GoogleButton = () => {
  const { t } = useText()
  const { signIn } = useSession()
  const webClientId = useConfig()?.googleClientId
  const [isBusy, setIsBusy] = useState(false)
  if (!webClientId || Platform.OS !== "android") return null

  const start = async () => {
    setIsBusy(true)
    try {
      GoogleSignin.configure({ webClientId })
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true })
      const result = await GoogleSignin.signIn()
      if (!isSuccessResponse(result) || !result.data.idToken) return
      await signIn(await api<{ user: Me; token: string }>("/auth/google", { body: { credential: result.data.idToken } }))
    } catch (error) {
      if (!isErrorWithCode(error) || error.code !== statusCodes.IN_PROGRESS) toast.error(explain(error))
    } finally {
      setIsBusy(false)
    }
  }
  return (
    <Button look="plain" busy={isBusy} onPress={start}>
      {t("auth.google")}
    </Button>
  )
}

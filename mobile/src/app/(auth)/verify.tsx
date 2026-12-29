import { useLocalSearchParams } from "expo-router"
import { useEffect, useState } from "react"
import { View } from "react-native"
import { Button } from "@/components/button"
import { Field } from "@/components/field"
import { Screen } from "@/components/screen"
import { Text } from "@/components/text"
import { useSend } from "@/lib/hooks"
import { explain, useText } from "@/lib/i18n"
import { useSession } from "@/lib/session"
import { colors, fonts } from "@/lib/theme"
import type { Me } from "@/lib/types"

const WAIT = 45

export default function Verify() {
  const { t } = useText()
  const { email } = useLocalSearchParams<{ email: string }>()
  const { signIn } = useSession()
  const [code, setCode] = useState("")
  const [wait, setWait] = useState(WAIT)
  const verify = useSend<{ user: Me; token: string }>({ onDone: signIn, quiet: true })
  const resend = useSend({ done: t("auth.resent"), onDone: () => setWait(WAIT) })

  useEffect(() => {
    if (!wait) return
    const timer = setTimeout(() => setWait(wait - 1), 1000)
    return () => clearTimeout(timer)
  }, [wait])

  const check = (value: string) => verify.send({ path: "/auth/verify", body: { email, code: value } })
  const write = (value: string) => {
    const digits = value.replace(/\D/g, "").slice(0, 6)
    setCode(digits)
    if (digits.length === 6 && digits !== code) check(digits)
  }

  return (
    <Screen>
      <View style={{ gap: 6 }}>
        <Text look="title">{t("auth.checkEmail")}</Text>
        <Text color={colors.muted}>{t("auth.codeSent", { email })}</Text>
      </View>
      <Field
        label={t("auth.code")}
        value={code}
        onChangeText={write}
        autoFocus
        keyboardType="number-pad"
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        error={verify.error && code.length === 6 ? explain(verify.error) : undefined}
        style={{ fontFamily: fonts.semibold, fontSize: 26, letterSpacing: 10, textAlign: "center", minHeight: 62 }}
      />
      <Button onPress={() => check(code)} busy={verify.isPending} disabled={code.length < 6}>
        {t("auth.confirm")}
      </Button>
      <Button
        look="quiet"
        small
        disabled={wait > 0}
        busy={resend.isPending}
        onPress={() => resend.send({ path: "/auth/verify/resend", body: { email } })}
        style={{ alignSelf: "center" }}
      >
        {wait > 0 ? t("auth.resendIn", { n: wait }) : t("auth.resend")}
      </Button>
    </Screen>
  )
}

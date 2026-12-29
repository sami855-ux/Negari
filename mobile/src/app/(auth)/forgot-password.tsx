import { MailCheck } from "lucide-react-native"
import { useState } from "react"
import { View } from "react-native"
import { Empty } from "@/components/bits"
import { Button } from "@/components/button"
import { Field } from "@/components/field"
import { Screen, goBack } from "@/components/screen"
import { Text } from "@/components/text"
import { useSend } from "@/lib/hooks"
import { useText } from "@/lib/i18n"
import { colors } from "@/lib/theme"

export default function ForgotPassword() {
  const { t } = useText()
  const [email, setEmail] = useState("")
  const { send, isPending, isSuccess, fields } = useSend()
  const submit = () => send({ path: "/auth/forgot-password", body: { email: email.trim() } })

  if (isSuccess) {
    return (
      <Screen>
        <Empty icon={MailCheck} title={t("auth.linkSent")}>
          {t("auth.linkSentHint", { email: email.trim() })}
        </Empty>
        <Button look="plain" onPress={goBack}>
          {t("back")}
        </Button>
      </Screen>
    )
  }
  return (
    <Screen>
      <View style={{ gap: 6 }}>
        <Text look="title">{t("auth.forgotTitle")}</Text>
        <Text color={colors.muted}>{t("auth.forgotHint")}</Text>
      </View>
      <Field
        label={t("auth.email")}
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        keyboardType="email-address"
        returnKeyType="send"
        onSubmitEditing={submit}
        error={fields.email}
      />
      <Button onPress={submit} busy={isPending} disabled={!email.trim()}>
        {t("auth.sendLink")}
      </Button>
    </Screen>
  )
}

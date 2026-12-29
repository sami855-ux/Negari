import { router } from "expo-router"
import { useState } from "react"
import { View } from "react-native"
import { Empty } from "@/components/bits"
import { Button } from "@/components/button"
import { CodeField, ContactField, isPhone } from "@/components/contact"
import { PasswordField } from "@/components/field"
import { MailCheck } from "@/components/icons"
import { Screen, goBack } from "@/components/screen"
import { Text } from "@/components/text"
import { useConfig, useSend } from "@/lib/hooks"
import { explain, useText } from "@/lib/i18n"
import { colors } from "@/lib/theme"

const Head = ({ title, hint }: { title: string; hint: string }) => (
  <View style={{ gap: 6 }}>
    <Text look="title" accessibilityRole="header">
      {title}
    </Text>
    <Text color={colors.muted}>{hint}</Text>
  </View>
)

const NewPassword = ({ contact }: { contact: string }) => {
  const { t } = useText()
  const [code, setCode] = useState("")
  const [password, setPassword] = useState("")
  const { send, isPending, error, fields } = useSend({ done: t("auth.passwordSaved"), onDone: () => router.replace("/login"), quiet: true })
  const submit = () => send({ path: "/auth/reset-password", body: { contact, code, password } })
  const isReady = code.length === 6 && password.length >= 8
  return (
    <Screen>
      <Head title={t("auth.checkMessages")} hint={t("auth.codeMaybe", { contact })} />
      <CodeField value={code} onChange={setCode} error={error && !fields.password ? explain(error) : undefined} />
      <PasswordField
        label={t("account.new")}
        hint={t("auth.passwordHint")}
        value={password}
        onChangeText={setPassword}
        autoComplete="new-password"
        textContentType="newPassword"
        error={fields.password}
        onSubmitEditing={() => isReady && submit()}
      />
      <Button onPress={submit} busy={isPending} disabled={!isReady}>
        {t("auth.savePassword")}
      </Button>
    </Screen>
  )
}

export default function ForgotPassword() {
  const { t } = useText()
  const takesPhones = useConfig()?.phoneNumbers
  const [value, setValue] = useState("")
  const contact = value.trim()
  const { send, isPending, isSuccess, fields } = useSend()
  const submit = () => send({ path: "/auth/forgot-password", body: { contact } })

  if (isSuccess && isPhone(contact)) return <NewPassword contact={contact} />
  if (isSuccess) {
    return (
      <Screen>
        <Empty icon={MailCheck} title={t("auth.linkSent")}>
          {t("auth.linkSentHint", { contact })}
        </Empty>
        <Button look="plain" onPress={goBack}>
          {t("back")}
        </Button>
      </Screen>
    )
  }
  return (
    <Screen>
      <Head title={t("auth.forgotTitle")} hint={t(takesPhones ? "auth.forgotHintPhone" : "auth.forgotHint")} />
      <ContactField value={value} onChangeText={setValue} returnKeyType="send" onSubmitEditing={() => contact && submit()} error={fields.contact} />
      <Button onPress={submit} busy={isPending} disabled={!contact}>
        {t("next")}
      </Button>
    </Screen>
  )
}

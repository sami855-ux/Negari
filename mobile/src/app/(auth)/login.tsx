import { router } from "expo-router"
import { type ComponentRef, useRef, useState } from "react"
import { type TextInput, View } from "react-native"
import { Button } from "@/components/button"
import { Field, PasswordField } from "@/components/field"
import { GoogleButton } from "@/components/google-button"
import { Screen } from "@/components/screen"
import { Text } from "@/components/text"
import { toast } from "@/components/toast"
import { ApiError, api } from "@/lib/api"
import { explain, explainFields, useText } from "@/lib/i18n"
import { useSession } from "@/lib/session"
import type { Me } from "@/lib/types"

export default function Login() {
  const { t } = useText()
  const { signIn } = useSession()
  const password = useRef<ComponentRef<typeof TextInput>>(null)
  const [values, setValues] = useState({ email: "", password: "" })
  const [problems, setProblems] = useState<Record<string, string>>({})
  const [isBusy, setIsBusy] = useState(false)

  const submit = async () => {
    const email = values.email.trim()
    if (!email || !values.password || isBusy) return
    setIsBusy(true)
    setProblems({})
    try {
      await signIn(await api<{ user: Me; token: string }>("/auth/login", { body: { ...values, email } }))
    } catch (error) {
      if (error instanceof ApiError && error.code === "EMAIL_NOT_VERIFIED") router.push({ pathname: "/verify", params: { email } })
      else if (error instanceof ApiError && error.status === 401) setProblems({ password: explain(error) })
      else if (error instanceof ApiError && error.status === 422) setProblems(explainFields(error))
      else toast.error(explain(error))
      setIsBusy(false)
    }
  }

  return (
    <Screen>
      <Text look="title">{t("auth.welcomeBack")}</Text>
      <Field
        label={t("auth.email")}
        value={values.email}
        onChangeText={(email) => setValues({ ...values, email })}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        keyboardType="email-address"
        textContentType="username"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => password.current?.focus()}
        error={problems.email}
      />
      <PasswordField
        ref={password}
        label={t("auth.password")}
        value={values.password}
        onChangeText={(value) => setValues({ ...values, password: value })}
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={submit}
        error={problems.password}
      />
      <View style={{ gap: 10 }}>
        <Button onPress={submit} busy={isBusy} disabled={!values.email || !values.password}>
          {t("auth.signIn")}
        </Button>
        <GoogleButton />
      </View>
      <View style={{ alignItems: "center", gap: 4 }}>
        <Button look="quiet" small onPress={() => router.push("/forgot-password")}>
          {t("auth.forgot")}
        </Button>
        <Button look="quiet" small onPress={() => router.replace("/signup")}>
          {t("auth.noAccount")}
        </Button>
      </View>
    </Screen>
  )
}

import { router } from "expo-router"
import { type ComponentRef, useRef, useState } from "react"
import { type TextInput, View } from "react-native"
import { Button } from "@/components/button"
import { ContactField } from "@/components/contact"
import { PasswordField } from "@/components/field"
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
  const [values, setValues] = useState({ contact: "", password: "" })
  const [problems, setProblems] = useState<Record<string, string>>({})
  const [isBusy, setIsBusy] = useState(false)

  const submit = async () => {
    const contact = values.contact.trim()
    if (!contact || !values.password || isBusy) return
    setIsBusy(true)
    setProblems({})
    try {
      await signIn(await api<{ user: Me; token: string }>("/auth/login", { body: { ...values, contact } }))
    } catch (error) {
      if (error instanceof ApiError && error.code === "NOT_VERIFIED") router.push({ pathname: "/verify", params: { contact } })
      else if (error instanceof ApiError && error.status === 401) setProblems({ password: explain(error) })
      else if (error instanceof ApiError && error.status === 422) setProblems(explainFields(error))
      else toast.error(explain(error))
      setIsBusy(false)
    }
  }

  return (
    <Screen>
      <Text look="title">{t("auth.welcomeBack")}</Text>
      <ContactField
        value={values.contact}
        onChangeText={(contact) => {
          setValues({ ...values, contact })
          setProblems({})
        }}
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => password.current?.focus()}
        error={problems.contact}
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
        <Button onPress={submit} busy={isBusy} disabled={!values.contact || !values.password}>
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

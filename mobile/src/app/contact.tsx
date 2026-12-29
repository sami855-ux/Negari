import { useLocalSearchParams } from "expo-router"
import { useState } from "react"
import { View } from "react-native"
import { Button } from "@/components/button"
import { CodeField } from "@/components/contact"
import { Field } from "@/components/field"
import { Header, Screen, goBack } from "@/components/screen"
import { Text } from "@/components/text"
import { useSend } from "@/lib/hooks"
import { explain, useText } from "@/lib/i18n"
import { useMe, useSession } from "@/lib/session"
import { colors } from "@/lib/theme"
import type { Me } from "@/lib/types"

/** A new email or phone number counts once its code came back. */
export default function ContactPage() {
  const { t } = useText()
  const { kind } = useLocalSearchParams<{ kind: "email" | "phone" }>()
  const me = useMe()
  const { update } = useSession()
  const [value, setValue] = useState("")
  const [code, setCode] = useState("")
  const [isSent, setIsSent] = useState(false)
  const contact = value.trim()
  const ask = useSend({ onDone: () => setIsSent(true) })
  const verify = useSend<Me>({
    done: t("saved"),
    onDone: (next) => {
      update(next)
      goBack()
    },
    quiet: true,
  })
  const isPhone = kind === "phone"
  const title = me[kind] ? (isPhone ? "account.changePhone" : "account.changeEmail") : isPhone ? "account.addPhone" : "account.addEmail"
  const request = () => ask.send({ path: "/me/contact", body: { contact } })
  const check = (given: string) => verify.send({ path: "/me/contact/verify", body: { contact, code: given } })

  return (
    <Screen header={<Header close onBack={goBack} />}>
      <View style={{ gap: 6 }}>
        <Text look="title" accessibilityRole="header">
          {t(isSent ? (isPhone ? "auth.checkMessages" : "auth.checkEmail") : title)}
        </Text>
        <Text color={colors.muted}>{isSent ? t("auth.codeSent", { contact }) : t("account.codeHint")}</Text>
      </View>
      {isSent ? (
        <>
          <CodeField value={code} onChange={setCode} onFull={check} error={verify.error && code.length === 6 ? explain(verify.error) : undefined} />
          <Button onPress={() => check(code)} busy={verify.isPending} disabled={code.length < 6}>
            {t("auth.confirm")}
          </Button>
        </>
      ) : (
        <>
          <Field
            label={t(isPhone ? "auth.phone" : "auth.email")}
            value={value}
            onChangeText={setValue}
            autoFocus
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete={isPhone ? "tel" : "email"}
            keyboardType={isPhone ? "phone-pad" : "email-address"}
            placeholder={isPhone ? "0911 234 567" : undefined}
            returnKeyType="send"
            onSubmitEditing={() => contact && request()}
            error={ask.fields.contact}
          />
          <Button onPress={request} busy={ask.isPending} disabled={!contact}>
            {t("account.sendCode")}
          </Button>
        </>
      )}
    </Screen>
  )
}

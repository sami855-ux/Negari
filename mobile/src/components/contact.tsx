import type { ComponentProps } from "react"
import { useConfig } from "@/lib/hooks"
import { useText } from "@/lib/i18n"
import { fonts } from "@/lib/theme"
import { Field } from "./field"

export const isPhone = (contact: string) => !contact.includes("@")

/** A phone number works too, once the server can send SMS. */
export const ContactField = (props: Omit<ComponentProps<typeof Field>, "label">) => {
  const { t } = useText()
  const takesPhones = useConfig()?.phoneNumbers
  return (
    <Field
      label={t(takesPhones ? "auth.contact" : "auth.email")}
      autoCapitalize="none"
      autoCorrect={false}
      autoComplete="username"
      keyboardType="email-address"
      textContentType="username"
      {...props}
    />
  )
}

type CodeProps = Omit<ComponentProps<typeof Field>, "label" | "onChange" | "onChangeText"> & { value: string; onChange: (code: string) => void; onFull?: (code: string) => void }

export const CodeField = ({ value, onChange, onFull, ...props }: CodeProps) => {
  const { t } = useText()
  const write = (text: string) => {
    const digits = text.replace(/\D/g, "").slice(0, 6)
    onChange(digits)
    if (digits.length === 6 && digits !== value) onFull?.(digits)
  }
  return (
    <Field
      label={t("auth.code")}
      value={value}
      onChangeText={write}
      autoFocus
      keyboardType="number-pad"
      autoComplete="one-time-code"
      textContentType="oneTimeCode"
      style={{ fontFamily: fonts.semibold, fontSize: 26, letterSpacing: 10, textAlign: "center", minHeight: 62 }}
      {...props}
    />
  )
}

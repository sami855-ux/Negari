"use client"

import type { ComponentProps } from "react"
import { Input } from "@/components/ui/field"
import { useGet } from "@/lib/hooks"

export const isPhone = (contact: string) => !contact.includes("@")

/** A phone number works too, once the server can send SMS. */
export const useTakesPhones = () => useGet<{ phoneNumbers: boolean }>("/public/config").data?.phoneNumbers ?? false

export const ContactInput = (props: Omit<ComponentProps<typeof Input>, "label">) => {
  const takesPhones = useTakesPhones()
  return <Input label={takesPhones ? "Email or phone number" : "Email"} name="contact" type="text" inputMode="email" autoComplete="username" autoCapitalize="none" spellCheck={false} required {...props} />
}

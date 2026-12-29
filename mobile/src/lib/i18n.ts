import AsyncStorage from "@react-native-async-storage/async-storage"
import { getLocales } from "expo-localization"
import { useSyncExternalStore } from "react"
import am from "../locales/am"
import en, { type Key } from "../locales/en"

export type { Key }
export type Locale = "en" | "am"
type Values = Record<string, string | number>

const STORED = "negari.locale"
const TEXTS: Record<Locale, Record<Key, string>> = { en, am }
export const LANGUAGES: Record<Locale, string> = { en: "English", am: "አማርኛ" }

let locale: Locale = getLocales()[0]?.languageCode === "am" ? "am" : "en"
let isChosen = false
const listeners = new Set<() => void>()

const listen = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

const show = (next: Locale) => {
  if (next === locale) return
  locale = next
  listeners.forEach((listener) => listener())
}

export const getLocale = () => locale

/** A language someone picked on this phone wins over the one saved with their account. */
export const setLocale = async (next: Locale, { chosen = true } = {}) => {
  if (!chosen && isChosen) return
  isChosen ||= chosen
  show(next)
  if (chosen) await AsyncStorage.setItem(STORED, next)
}

export const loadLocale = async () => {
  const stored = await AsyncStorage.getItem(STORED).catch(() => null)
  if (stored !== "en" && stored !== "am") return
  isChosen = true
  show(stored)
}

export const hasChosenLocale = () => isChosen

export const isKey = (key: string): key is Key => key in en

export const t = (key: Key, values: Values = {}) =>
  TEXTS[locale][key].replace(/\{(\w+)\}/g, (whole, name) => (name in values ? String(values[name]) : whole))

type Counted = Key extends infer K ? (K extends `${infer Base}.one` ? Base : never) : never
export const tn = (key: Counted, n: number, values: Values = {}) => t(`${key}.${n === 1 ? "one" : "many"}` as Key, { n, ...values })

/** The server explains problems in English, so the app says the common ones in its own words. */
export const explain = (error: unknown) => {
  const { code, message } = error as { code?: string; message?: string }
  const key = `error.${code}`
  if (isKey(key)) return t(key)
  return locale === "en" && message ? message : t("error.FAILED")
}
/** What to show below each field that wasn't right. */
export const explainFields = (error: unknown): Record<string, string> => {
  const { code, fields = {} } = (error ?? {}) as { code?: string; fields?: Record<string, string> }
  const say = (name: string) => {
    const key = `field.${name}`
    return code === "INVALID_INPUT" && isKey(key) ? t(key) : explain(error)
  }
  return Object.fromEntries(Object.keys(fields).map((name) => [name, say(name)]))
}

export const useText = () => {
  const current = useSyncExternalStore(listen, getLocale, getLocale)
  return { t, tn, locale: current }
}

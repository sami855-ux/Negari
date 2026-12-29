import AsyncStorage from "@react-native-async-storage/async-storage"
import { useQueryClient } from "@tanstack/react-query"
import { type ReactNode, createContext, use, useCallback, useEffect, useMemo, useState } from "react"
import { AppState } from "react-native"
import { toast } from "@/components/toast"
import { api, getToken, setToken, whenExpired } from "./api"
import { type Locale, getLocale, hasChosenLocale, setLocale, t } from "./i18n"
import { registerPush, removePush } from "./push"
import { readToken, saveToken } from "./storage"
import { type Tone, tones } from "./theme"
import type { Me } from "./types"

const ME = "negari.me"

type Session = {
  me: Me | null
  isReady: boolean
  signIn: (result: { user: Me; token: string }) => Promise<void>
  signOut: () => Promise<void>
  update: (me: Me) => void
}
const SessionContext = createContext<Session | null>(null)

export const useSession = () => {
  const session = use(SessionContext)
  if (!session) throw new Error("useSession needs the SessionProvider")
  return session
}
export const useMe = () => {
  const { me } = useSession()
  if (!me) throw new Error("useMe needs someone who is signed in")
  return me
}
/** The base color of whoever is signed in. Visitors see the residents' green. */
export const useTone = (): Tone => tones[use(SessionContext)?.me?.role ?? "CITIZEN"]

const matchLocale = async (user: Me) => {
  if (!hasChosenLocale()) return setLocale(user.locale === "am" ? "am" : "en", { chosen: false })
  if (user.locale !== getLocale()) await api("/me", { method: "PATCH", body: { locale: getLocale() satisfies Locale } }).catch(() => {})
}

export const SessionProvider = ({ children }: { children: ReactNode }) => {
  const client = useQueryClient()
  const [me, setMe] = useState<Me | null>(null)
  const [isReady, setIsReady] = useState(false)

  const update = useCallback((next: Me) => {
    setMe(next)
    AsyncStorage.setItem(ME, JSON.stringify(next)).catch(() => {})
  }, [])

  const forget = useCallback(async () => {
    setToken(null)
    setMe(null)
    await Promise.allSettled([saveToken(null), AsyncStorage.removeItem(ME)])
    client.clear()
  }, [client])

  const signIn = useCallback(
    async ({ user, token }: { user: Me; token: string }) => {
      client.clear()
      setToken(token)
      await saveToken(token)
      update(user)
      matchLocale(user)
      registerPush()
    },
    [client, update]
  )

  const signOut = useCallback(async () => {
    await removePush()
    await forget()
  }, [forget])

  useEffect(() => {
    whenExpired(() => {
      forget()
      toast.info(t("auth.expired"))
    })
    const refresh = () => api<Me>("/auth/me").then(update).catch(() => {})
    const open = async () => {
      const [token, stored] = await Promise.all([readToken(), AsyncStorage.getItem(ME).catch(() => null)])
      if (token) {
        setToken(token)
        if (stored) setMe(JSON.parse(stored))
        // With a saved account the app opens at once, also without a connection.
        const fresh = refresh()
        if (!stored) await fresh
        registerPush()
      }
      setIsReady(true)
    }
    open()
    const watcher = AppState.addEventListener("change", (state) => {
      if (state === "active" && getToken()) refresh()
    })
    return () => watcher.remove()
  }, [forget, update])

  const session = useMemo(() => ({ me, isReady, signIn, signOut, update }), [me, isReady, signIn, signOut, update])
  return <SessionContext value={session}>{children}</SessionContext>
}

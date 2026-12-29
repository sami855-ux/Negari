"use client"

import Script from "next/script"
import { useEffect, useRef } from "react"
import { useSend } from "@/lib/hooks"
import { loadPage } from "@/lib/navigate"

const GOOGLE = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID
const TELEGRAM = process.env.NEXT_PUBLIC_TELEGRAM_BOT

type Google = {
  accounts: {
    id: {
      initialize: (options: { client_id: string; callback: (result: { credential: string }) => void }) => void
      renderButton: (element: HTMLElement, options: Record<string, unknown>) => void
    }
  }
}
declare global {
  interface Window {
    google?: Google
    onTelegramAuth?: (user: Record<string, unknown>) => void
  }
}

export const OtherWays = ({ goal = "/dashboard" }: { goal?: string }) => {
  const googleBox = useRef<HTMLDivElement>(null)
  const telegramBox = useRef<HTMLDivElement>(null)
  const { send } = useSend({ onDone: () => loadPage(goal) })

  const showGoogle = () => {
    if (!window.google || !googleBox.current || !GOOGLE) return
    window.google.accounts.id.initialize({
      client_id: GOOGLE,
      callback: ({ credential }) => send({ path: "/auth/google", body: { credential } }),
    })
    window.google.accounts.id.renderButton(googleBox.current, { theme: "outline", size: "large", width: 380, text: "continue_with" })
  }

  useEffect(() => {
    if (!TELEGRAM || !telegramBox.current) return
    window.onTelegramAuth = (user) => send({ path: "/auth/telegram", body: user })
    const script = document.createElement("script")
    script.src = "https://telegram.org/js/telegram-widget.js?22"
    script.async = true
    script.dataset.telegramLogin = TELEGRAM
    script.dataset.size = "large"
    script.dataset.onauth = "onTelegramAuth(user)"
    telegramBox.current.replaceChildren(script)
  }, [send])

  if (!GOOGLE && !TELEGRAM) return null
  return (
    <div className="mt-6 space-y-3 border-t border-line pt-6">
      {GOOGLE && (
        <>
          <Script src="https://accounts.google.com/gsi/client" onReady={showGoogle} />
          <div ref={googleBox} className="min-h-10" />
        </>
      )}
      {TELEGRAM && <div ref={telegramBox} className="min-h-10" />}
    </div>
  )
}

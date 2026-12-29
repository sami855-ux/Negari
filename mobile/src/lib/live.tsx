import { type Href, router, useGlobalSearchParams, usePathname } from "expo-router"
import { type ReactNode, createContext, use, useEffect, useEffectEvent, useState } from "react"
import { AppState } from "react-native"
import { type Socket, io } from "socket.io-client"
import { toast } from "@/components/toast"
import { API_URL, getToken, markOnline } from "./api"
import { useRefresh } from "./hooks"
import { explain, t } from "./i18n"
import { closeOutbox, flush, openOutbox } from "./outbox"
import { useNetwork } from "./network"
import { useSession } from "./session"
import type { Notice } from "./types"

const SocketContext = createContext<Socket | null>(null)
export const useSocket = () => use(SocketContext)

export const noticeLink = ({ reportId, userId, planId }: Notice["metadata"]): Href | null => {
  if (reportId) return { pathname: "/report/[id]", params: { id: reportId } }
  if (planId) return { pathname: "/planned", params: { id: planId } }
  return userId ? { pathname: "/chat/[id]", params: { id: userId } } : null
}

export const LiveProvider = ({ children }: { children: ReactNode }) => {
  const { me } = useSession()
  const userId = me?.id
  const refresh = useRefresh()
  const isOnline = useNetwork()
  const pathname = usePathname()
  const { id: openId } = useGlobalSearchParams<{ id?: string }>()
  const [socket, setSocket] = useState<Socket | null>(null)

  const announce = useEffectEvent((notice: Notice) => {
    refresh("/notifications")
    const { reportId, userId: from } = notice.metadata
    const isOpen = openId && pathname.includes(openId) && (openId === reportId || openId === from)
    const link = noticeLink(notice.metadata)
    if (!isOpen) toast[notice.type === "DANGER" ? "error" : "info"](notice.title, { hint: notice.message, onPress: link ? () => router.push(link) : undefined })
  })
  const catchUp = useEffectEvent(() => refresh("/"))

  useEffect(() => {
    if (!userId) return
    openOutbox(userId, {
      onSent: ({ title }) => {
        toast.success(t("offline.sent", { title }))
        refresh("/reports")
      },
      onRefused: ({ title }, error) => toast.error(t("offline.refused", { title }), { hint: explain(error), onPress: () => router.push("/outbox") }),
    })
    return closeOutbox
  }, [refresh, userId])

  useEffect(() => {
    if (isOnline) flush()
  }, [isOnline])

  useEffect(() => {
    if (!userId) return
    const live = io(API_URL, { transports: ["websocket"], auth: (send) => send({ token: getToken() }) })
    let wasConnected = false
    live.on("connect", () => {
      markOnline()
      setSocket(live)
      if (wasConnected) catchUp()
      wasConnected = true
      flush()
    })
    live.on("notification", announce)
    live.on("report", () => refresh("/reports"))
    live.on("alert", () => refresh("/reports"))
    live.on("comment", ({ reportId }) => refresh(`/reports/${reportId}`))
    for (const event of ["message", "message:read", "message:deleted", "presence"]) live.on(event, () => refresh("/messages"))
    const watcher = AppState.addEventListener("change", (state) => {
      if (state === "active") live.connect()
      else if (state === "background") live.disconnect()
    })
    return () => {
      watcher.remove()
      live.disconnect()
      setSocket(null)
    }
  }, [refresh, userId])

  return <SocketContext value={socket}>{children}</SocketContext>
}

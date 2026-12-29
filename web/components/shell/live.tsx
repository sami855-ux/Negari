"use client"

import { useQueryClient } from "@tanstack/react-query"
import { useRouter } from "next/navigation"
import { type ReactNode, createContext, useContext, useEffect, useEffectEvent, useState } from "react"
import { type Socket, io } from "socket.io-client"
import { toast } from "sonner"
import { api } from "@/lib/api"
import type { Me, Notice } from "@/lib/types"

const MeContext = createContext<Me | null>(null)
const SocketContext = createContext<Socket | null>(null)

export const useMe = () => {
  const me = useContext(MeContext)
  if (!me) throw new Error("useMe needs a signed in page")
  return me
}
export const useSocket = () => useContext(SocketContext)

export const noticeLink = ({ metadata }: Notice) =>
  metadata.reportId ? `/reports/${metadata.reportId}` : metadata.planId ? "/planned" : metadata.userId ? `/messages?with=${metadata.userId}` : null

export const Live = ({ me, children }: { me: Me; children: ReactNode }) => {
  const client = useQueryClient()
  const router = useRouter()
  const [socket, setSocket] = useState<Socket | null>(null)

  const refresh = useEffectEvent((...starts: string[]) =>
    client.invalidateQueries({ predicate: ({ queryKey }) => starts.some((start) => String(queryKey[0]).startsWith(start)) })
  )
  const announce = useEffectEvent((notice: Notice) => {
    const link = noticeLink(notice)
    toast(notice.title, {
      description: notice.message,
      action: link ? { label: "Open", onClick: () => router.push(link) } : undefined,
    })
  })

  useEffect(() => {
    const live = io(process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000", {
      // Tickets last a minute, so every connection asks for a new one.
      auth: (send) => {
        api<{ ticket: string }>("/auth/socket-ticket")
          .then(({ ticket }) => send({ token: ticket }))
          .catch(() => send({}))
      },
    })
    live.on("connect", () => setSocket(live))
    live.on("connect_error", () => {
      if (!live.active) setTimeout(() => live.connect(), 5000)
    })
    live.io.on("reconnect", () => refresh("/"))
    live.on("notification", (notice: Notice) => {
      announce(notice)
      refresh("/notifications")
    })
    live.on("report", () => refresh("/reports", "/stats"))
    live.on("alert", () => refresh("/reports/alerts"))
    live.on("comment", ({ reportId }) => refresh(`/reports/${reportId}/comments`))
    for (const event of ["message", "message:read", "message:deleted", "presence"]) live.on(event, () => refresh("/messages"))
    return () => {
      live.disconnect()
      setSocket(null)
    }
  }, [])

  return (
    <MeContext value={me}>
      <SocketContext value={socket}>{children}</SocketContext>
    </MeContext>
  )
}

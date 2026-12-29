import { useLastNotificationResponse } from "expo-notifications"
import { router } from "expo-router"
import { useEffect, useRef } from "react"
import { api } from "./api"
import { noticeLink } from "./live"
import { useSession } from "./session"

/** Opens the report or chat a push message is about, also when the tap started the app. */
export const usePushTaps = () => {
  const { me, isReady } = useSession()
  const userId = me?.id
  const response = useLastNotificationResponse()
  const handled = useRef<string>(null)
  useEffect(() => {
    const request = response?.notification.request
    if (!isReady || !userId || !request || handled.current === request.identifier) return
    handled.current = request.identifier
    const { noticeId, ...metadata } = (request.content.data ?? {}) as { noticeId?: string; reportId?: string; userId?: string; planId?: string }
    if (noticeId) api(`/notifications/${noticeId}/read`, { method: "POST" }).catch(() => {})
    const link = noticeLink(metadata)
    if (link) router.push(link)
  }, [isReady, response, userId])
}

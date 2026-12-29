import { useGet, useList } from "./hooks"
import type { Conversation, Notice } from "./types"

export const useUnread = () => {
  const notices = useList<Notice>("/notifications?pageSize=1").data?.meta.unread ?? 0
  const messages = useGet<Conversation[]>("/messages").data?.reduce((sum, { unread }) => sum + unread, 0) ?? 0
  return { notices, messages, total: notices + messages }
}

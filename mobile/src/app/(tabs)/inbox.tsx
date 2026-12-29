import { router } from "expo-router"
import { Bell, CalendarDays, CheckCheck, CircleCheck, ClipboardList, Inbox, type LucideIcon, MessageCircle, MessageCirclePlus, MessagesSquare, Megaphone, RotateCcw, Siren, Star, TriangleAlert, UserRoundCheck } from "@/components/icons"
import { type ReactElement, useState } from "react"
import { FlatList, StyleSheet, View } from "react-native"
import { Avatar, Badge, Empty, Failed, Loading } from "@/components/bits"
import { IconButton } from "@/components/button"
import { Press } from "@/components/press"
import { OfflineBar, TabFrame, TabTitle, useTabPage } from "@/components/screen"
import { Text } from "@/components/text"
import { api } from "@/lib/api"
import { ago } from "@/lib/format"
import { useGet, usePages, usePull, useRefresh, useSend } from "@/lib/hooks"
import { useText } from "@/lib/i18n"
import { noticeLink } from "@/lib/live"
import { useTone } from "@/lib/session"
import { colors } from "@/lib/theme"
import type { Conversation, Notice } from "@/lib/types"
import { useUnread } from "@/lib/unread"

const ICONS: Record<string, LucideIcon> = {
  NEW_REPORT: ClipboardList,
  STATUS_UPDATED: CircleCheck,
  ASSIGNED_TO_YOU: UserRoundCheck,
  ASSIGNED_WORKER: UserRoundCheck,
  REPORT_REOPENED: RotateCcw,
  FEEDBACK: Star,
  COMMENT: MessagesSquare,
  MESSAGE: MessageCircle,
  OVERDUE: TriangleAlert,
  SYSTEM_ALERT: Megaphone,
  DANGER: Siren,
  PLANNED_WORK: CalendarDays,
}

const NoticeRow = ({ notice }: { notice: Notice }) => {
  const tone = useTone()
  const refresh = useRefresh()
  const Icon = ICONS[notice.type] ?? Bell
  const link = noticeLink(notice.metadata)
  const open = () => {
    if (!notice.isRead) {
      api(`/notifications/${notice.id}/read`, { method: "POST" })
        .then(() => refresh("/notifications"))
        .catch(() => {})
    }
    if (link) router.push(link)
  }
  return (
    <Press depth={0.985} onPress={open} style={styles.row}>
      <View style={[styles.icon, { backgroundColor: notice.isRead ? colors.fill : tone.soft }]}>
        <Icon size={22} color={notice.isRead ? colors.muted : tone.base} />
      </View>
      <View style={styles.text}>
        <View style={styles.line}>
          <Text look={notice.isRead ? "body" : "strong"} style={styles.grow} numberOfLines={2}>
            {notice.title}
          </Text>
          <Text look="small" color={colors.muted}>
            {ago(notice.createdAt)}
          </Text>
        </View>
        <Text look="small" color={colors.muted} numberOfLines={3}>
          {notice.message}
        </Text>
      </View>
      {!notice.isRead && <View style={[styles.dot, { backgroundColor: tone.base }]} />}
    </Press>
  )
}

const Notices = ({ head }: { head: ReactElement }) => {
  const { t } = useText()
  const { rows, error, refetch, more } = usePages<Notice>("/notifications?pageSize=30")
  const page = useTabPage(usePull(refetch))
  return (
    <FlatList
      {...page}
      ListHeaderComponent={head}
      data={rows}
      keyExtractor={({ id }) => id}
      renderItem={({ item }) => <NoticeRow notice={item} />}
      onEndReached={more}
      onEndReachedThreshold={0.5}
      ListEmptyComponent={
        rows ? (
          <Empty icon={Bell} title={t("inbox.empty")}>
            {t("inbox.emptyHint")}
          </Empty>
        ) : error ? (
          <Failed error={error} retry={refetch} />
        ) : (
          <Loading count={5} />
        )
      }
    />
  )
}

const ChatRow = ({ chat }: { chat: Conversation }) => {
  const { t } = useText()
  const tone = useTone()
  const { last, unread } = chat
  const text = last.text ?? t("inbox.photo")
  return (
    <Press depth={0.985} onPress={() => router.push({ pathname: "/chat/[id]", params: { id: chat.with.id } })} style={styles.row}>
      <Avatar person={chat.with} size={54} online={chat.with.isOnline} />
      <View style={styles.text}>
        <View style={styles.line}>
          <Text look="strong" style={styles.grow} numberOfLines={1}>
            {chat.with.username}
          </Text>
          <Text look="small" color={colors.muted}>
            {ago(last.createdAt)}
          </Text>
        </View>
        <View style={styles.line}>
          <Text look={unread ? "label" : "small"} color={unread ? colors.ink : colors.muted} style={styles.grow} numberOfLines={1}>
            {last.isMine ? `${t("you")}: ${text}` : text}
          </Text>
          <Badge count={unread} color={tone.base} />
        </View>
      </View>
    </Press>
  )
}

const Chats = ({ head }: { head: ReactElement }) => {
  const { t } = useText()
  const { data, error, refetch } = useGet<Conversation[]>("/messages")
  const page = useTabPage(usePull(refetch))
  return (
    <FlatList
      {...page}
      ListHeaderComponent={head}
      data={data}
      keyExtractor={({ id }) => id}
      renderItem={({ item }) => <ChatRow chat={item} />}
      ListEmptyComponent={
        data ? (
          <Empty icon={Inbox} title={t("inbox.noMessages")}>
            {t("inbox.noMessagesHint")}
          </Empty>
        ) : error ? (
          <Failed error={error} retry={refetch} />
        ) : (
          <Loading count={5} />
        )
      }
    />
  )
}

const Tab = ({ label, count, isOn, onPress }: { label: string; count: number; isOn: boolean; onPress: () => void }) => {
  const tone = useTone()
  return (
    <Press onPress={onPress} accessibilityRole="tab" accessibilityState={{ selected: isOn }} style={[styles.tab, isOn && { backgroundColor: tone.base }]}>
      <Text look="label" color={isOn ? colors.white : colors.ink}>
        {label}
      </Text>
      {count > 0 && (
        <Text look="label" color={isOn ? "rgba(255, 255, 255, 0.8)" : tone.base}>
          {count}
        </Text>
      )}
    </Press>
  )
}

export default function InboxPage() {
  const { t } = useText()
  const [tab, setTab] = useState<"notices" | "chats">("notices")
  const { notices, messages } = useUnread()
  const readAll = useSend({ refresh: ["/notifications"] })
  const head = (
    <View style={styles.head}>
      <TabTitle
        title={t("tab.inbox")}
        right={
          tab === "chats" ? (
            <IconButton look="fill" icon={MessageCirclePlus} label={t("inbox.newMessage")} onPress={() => router.push("/chat/new")} />
          ) : notices ? (
            <IconButton look="fill" icon={CheckCheck} label={t("inbox.readAll")} onPress={() => readAll.send({ path: "/notifications/read-all" })} />
          ) : null
        }
      />
      <OfflineBar />
      <View style={styles.tabs} accessibilityRole="tablist">
        <Tab isOn={tab === "notices"} onPress={() => setTab("notices")} label={t("inbox.notifications")} count={notices} />
        <Tab isOn={tab === "chats"} onPress={() => setTab("chats")} label={t("inbox.messages")} count={messages} />
      </View>
    </View>
  )
  return <TabFrame>{tab === "notices" ? <Notices head={head} /> : <Chats head={head} />}</TabFrame>
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  head: { gap: 18, paddingBottom: 12 },
  tabs: { flexDirection: "row", gap: 8 },
  tab: { minHeight: 42, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7, paddingHorizontal: 18, borderRadius: 21, backgroundColor: colors.fill },
  row: { flexDirection: "row", alignItems: "center", gap: 15, paddingVertical: 12 },
  icon: { width: 54, height: 54, borderRadius: 27, alignItems: "center", justifyContent: "center" },
  text: { flex: 1, gap: 2 },
  line: { flexDirection: "row", alignItems: "center", gap: 10 },
  dot: { width: 9, height: 9, borderRadius: 5 },
})

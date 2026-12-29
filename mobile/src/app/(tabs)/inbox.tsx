import { router } from "expo-router"
import { Bell, CheckCheck, CircleCheck, ClipboardList, Inbox, type LucideIcon, MessageCircle, MessageCirclePlus, MessagesSquare, Megaphone, RotateCcw, Star, TriangleAlert, UserRoundCheck } from "lucide-react-native"
import { useState } from "react"
import { FlatList, RefreshControl, StyleSheet, View } from "react-native"
import Animated, { FadeIn } from "react-native-reanimated"
import { Avatar, Badge, Empty, Failed, Loading } from "@/components/bits"
import { IconButton } from "@/components/button"
import { Press } from "@/components/press"
import { OfflineBar, TabHeader } from "@/components/screen"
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
      <View style={[styles.icon, { backgroundColor: notice.isRead ? colors.wash : tone.soft }]}>
        <Icon size={20} color={notice.isRead ? colors.muted : tone.base} />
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

const Notices = () => {
  const { t } = useText()
  const tone = useTone()
  const { rows, error, refetch, more } = usePages<Notice>("/notifications?pageSize=30")
  const pull = usePull(refetch)
  return (
    <FlatList
      data={rows}
      keyExtractor={({ id }) => id}
      renderItem={({ item }) => <NoticeRow notice={item} />}
      onEndReached={more}
      onEndReachedThreshold={0.5}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl {...pull} tintColor={tone.base} colors={[tone.base]} />}
      contentContainerStyle={styles.list}
      ListEmptyComponent={
        rows ? (
          <Empty icon={Bell} title={t("inbox.empty")}>
            {t("inbox.emptyHint")}
          </Empty>
        ) : error ? (
          <Failed error={error} retry={refetch} />
        ) : (
          <Loading count={5} height={64} />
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
      <Avatar person={chat.with} size={46} online={chat.with.isOnline} />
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

const Chats = () => {
  const { t } = useText()
  const tone = useTone()
  const { data, error, refetch } = useGet<Conversation[]>("/messages")
  const pull = usePull(refetch)
  return (
    <FlatList
      data={data}
      keyExtractor={({ id }) => id}
      renderItem={({ item }) => <ChatRow chat={item} />}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl {...pull} tintColor={tone.base} colors={[tone.base]} />}
      contentContainerStyle={styles.list}
      ListEmptyComponent={
        data ? (
          <Empty icon={Inbox} title={t("inbox.noMessages")}>
            {t("inbox.noMessagesHint")}
          </Empty>
        ) : error ? (
          <Failed error={error} retry={refetch} />
        ) : (
          <Loading count={5} height={64} />
        )
      }
    />
  )
}

const Tab = ({ label, count, isOn, onPress }: { label: string; count: number; isOn: boolean; onPress: () => void }) => {
  const tone = useTone()
  return (
    <Press onPress={onPress} accessibilityRole="tab" accessibilityState={{ selected: isOn }} style={[styles.tab, isOn && styles.tabOn]}>
      <Text look="label" color={isOn ? colors.ink : colors.muted}>
        {label}
      </Text>
      <Badge count={count} color={tone.base} />
    </Press>
  )
}

export default function InboxPage() {
  const { t } = useText()
  const tone = useTone()
  const [tab, setTab] = useState<"notices" | "chats">("notices")
  const { notices, messages } = useUnread()
  const readAll = useSend({ refresh: ["/notifications"] })

  return (
    <View style={styles.page}>
      <TabHeader
        title={t("tab.inbox")}
        right={
          tab === "chats" ? (
            <IconButton icon={MessageCirclePlus} label={t("inbox.newMessage")} color={tone.base} onPress={() => router.push("/chat/new")} />
          ) : notices ? (
            <IconButton icon={CheckCheck} label={t("inbox.readAll")} color={tone.base} onPress={() => readAll.send({ path: "/notifications/read-all" })} />
          ) : null
        }
      />
      <View style={styles.tabs} accessibilityRole="tablist">
        <Tab isOn={tab === "notices"} onPress={() => setTab("notices")} label={t("inbox.notifications")} count={notices} />
        <Tab isOn={tab === "chats"} onPress={() => setTab("chats")} label={t("inbox.messages")} count={messages} />
      </View>
      <OfflineBar />
      <Animated.View key={tab} entering={FadeIn.duration(180)} style={styles.grow}>
        {tab === "notices" ? <Notices /> : <Chats />}
      </Animated.View>
    </View>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.paper },
  grow: { flex: 1 },
  tabs: { flexDirection: "row", marginHorizontal: 20, marginBottom: 6, padding: 4, borderRadius: 14, backgroundColor: "#e7ebed" },
  tab: { flex: 1, minHeight: 40, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7, borderRadius: 11 },
  tabOn: { backgroundColor: colors.white, boxShadow: "0 1px 3px rgba(20, 24, 27, 0.12)" },
  list: { width: "100%", maxWidth: 720, alignSelf: "center", paddingHorizontal: 20, paddingTop: 6, paddingBottom: 28, flexGrow: 1 },
  row: { flexDirection: "row", alignItems: "center", gap: 13, paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: colors.line },
  icon: { width: 44, height: 44, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  text: { flex: 1, gap: 2 },
  line: { flexDirection: "row", alignItems: "center", gap: 10 },
  dot: { width: 9, height: 9, borderRadius: 5 },
})

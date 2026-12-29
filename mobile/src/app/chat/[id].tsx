import { useQueryClient } from "@tanstack/react-query"
import { randomUUID } from "expo-crypto"
import { Image } from "expo-image"
import { useIsFocused, useLocalSearchParams } from "expo-router"
import { Check, CheckCheck, Clock3 } from "lucide-react-native"
import { useEffect, useEffectEvent, useRef, useState } from "react"
import { FlatList, StyleSheet, View } from "react-native"
import Animated, { FadeIn, FadeInDown, FadeOut } from "react-native-reanimated"
import { Avatar, Failed } from "@/components/bits"
import { Composer } from "@/components/composer"
import { PhotoViewer, type Viewing } from "@/components/photos"
import { Press } from "@/components/press"
import { Header, OfflineBar } from "@/components/screen"
import { Confirm } from "@/components/sheet"
import { Text } from "@/components/text"
import { toast } from "@/components/toast"
import { api } from "@/lib/api"
import { appendFile } from "@/lib/files"
import { ago, clock, date, firstName } from "@/lib/format"
import { useGet, useRefresh, useSend } from "@/lib/hooks"
import { explain, useText } from "@/lib/i18n"
import { useSocket } from "@/lib/live"
import { choosePhotos } from "@/lib/photos"
import { useTone } from "@/lib/session"
import { colors } from "@/lib/theme"
import type { Contact, Message, Photo } from "@/lib/types"

type Chat = { with: Contact; messages: Message[] }
type Pending = { id: string; text: string | null; image: string | null }

const Bubble = ({ message, isPending, onHold, onPhoto }: { message: Message; isPending?: boolean; onHold?: () => void; onPhoto: (image: string) => void }) => {
  const { t } = useText()
  const tone = useTone()
  const { isMine, text, image, isRead, createdAt } = message
  const front = isMine ? colors.white : colors.ink
  const Tick = isPending ? Clock3 : isRead ? CheckCheck : Check
  return (
    <Animated.View entering={FadeInDown.duration(180)} style={[styles.side, isMine && styles.mine]}>
      <Press
        depth={0.985}
        onPress={image ? () => onPhoto(image) : undefined}
        onLongPress={onHold}
        accessibilityRole={image ? "button" : "text"}
        style={[styles.bubble, isMine ? { backgroundColor: tone.base, borderBottomRightRadius: 6 } : styles.theirs]}
      >
        {image && <Image source={image} style={styles.image} contentFit="cover" transition={150} accessibilityLabel={t("inbox.photo")} />}
        {text && <Text color={front}>{text}</Text>}
        <View style={styles.meta}>
          <Text look="tiny" color={isMine ? "rgba(255, 255, 255, 0.86)" : colors.muted}>
            {clock(createdAt)}
          </Text>
          {isMine && <Tick size={14} color="rgba(255, 255, 255, 0.9)" />}
        </View>
      </Press>
    </Animated.View>
  )
}

const useTyping = (id: string) => {
  const socket = useSocket()
  const [isTyping, setIsTyping] = useState(false)
  const lastTold = useRef(0)
  useEffect(() => {
    if (!socket) return
    let timer: ReturnType<typeof setTimeout>
    const hear = ({ userId }: { userId: string }) => {
      if (userId !== id) return
      setIsTyping(true)
      clearTimeout(timer)
      timer = setTimeout(() => setIsTyping(false), 3000)
    }
    socket.on("typing", hear)
    return () => {
      socket.off("typing", hear)
      clearTimeout(timer)
    }
  }, [id, socket])
  const tell = () => {
    if (Date.now() - lastTold.current < 1500) return
    lastTold.current = Date.now()
    socket?.emit("typing", id)
  }
  return { isTyping, tell }
}

export default function ChatPage() {
  const { t } = useText()
  const { id } = useLocalSearchParams<{ id: string }>()
  const path = `/messages/with/${id}`
  const client = useQueryClient()
  const refresh = useRefresh()
  const isFocused = useIsFocused()
  const { data, error, refetch } = useGet<Chat>(path)
  const { isTyping, tell } = useTyping(id)
  const [text, setText] = useState("")
  const [pending, setPending] = useState<Pending[]>([])
  const [viewing, setViewing] = useState<Viewing>(null)
  const [removing, setRemoving] = useState<string | null>(null)
  const remove = useSend({ onDone: () => setRemoving(null), refresh: ["/messages"] })

  const unread = data?.messages.filter(({ isMine, isRead }) => !isMine && !isRead).length ?? 0
  const markRead = useEffectEvent(() => {
    api(`${path}/read`, { method: "POST" })
      .then(() => refresh("/messages", "/notifications"))
      .catch(() => {})
  })
  useEffect(() => {
    if (unread && isFocused) markRead()
  }, [isFocused, unread])

  const deliver = async (message: Pending, photo?: Photo) => {
    setPending((now) => [...now, message])
    try {
      let body: unknown = { text: message.text }
      if (photo) {
        const form = new FormData()
        await appendFile(form, "image", photo)
        body = form
      }
      const sent = await api<Message>(path, { method: "POST", body })
      client.setQueryData<Chat>([path], (now) => now && { ...now, messages: [...now.messages.filter((row) => row.id !== sent.id), sent] })
      refresh("/messages")
    } catch (problem) {
      toast.error(explain(problem))
      if (message.text) setText((now) => now || message.text!)
    } finally {
      setPending((now) => now.filter((row) => row.id !== message.id))
    }
  }
  const send = () => {
    const written = text.trim()
    if (!written) return
    setText("")
    deliver({ id: randomUUID(), text: written, image: null })
  }
  const sendPhoto = async () => {
    try {
      const [photo] = await choosePhotos(1)
      if (photo) deliver({ id: randomUUID(), text: null, image: photo.uri }, photo)
    } catch (problem) {
      toast.error((problem as Error).message)
    }
  }

  const other = data?.with
  const now = new Date().toISOString()
  const rows: (Message & { isPending?: boolean })[] = [
    ...(data?.messages ?? []),
    ...pending.map((row) => ({ ...row, conversationId: "", isMine: true, senderId: "", isRead: false, createdAt: now, isPending: true })),
  ].reverse()
  const status = isTyping
    ? t("chat.typing", { name: firstName(other?.username ?? "") })
    : other?.isOnline
      ? t("chat.online")
      : other?.lastSeen
        ? t("chat.lastSeen", { time: ago(other.lastSeen) })
        : other && t(`role.${other.role}`)

  return (
    <View style={styles.page}>
      <Header>
        {other && (
          <View style={styles.person}>
            <Avatar person={other} size={38} online={other.isOnline} />
            <View style={styles.grow}>
              <Text look="strong" numberOfLines={1} accessibilityRole="header">
                {other.username}
              </Text>
              <Animated.View key={isTyping ? "typing" : "status"} entering={FadeIn.duration(150)} exiting={FadeOut.duration(100)}>
                <Text look="small" color={colors.muted} numberOfLines={1}>
                  {status}
                </Text>
              </Animated.View>
            </View>
          </View>
        )}
      </Header>
      <OfflineBar />
      {data ? (
        rows.length ? (
          <FlatList
            inverted
            data={rows}
            keyExtractor={(row) => row.id}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive"
            contentContainerStyle={styles.list}
            renderItem={({ item, index }) => {
              const before = rows[index + 1]
              const day = date(item.createdAt)
              return (
                <>
                  {(!before || date(before.createdAt) !== day) && (
                    <Text look="small" color={colors.muted} center style={styles.day}>
                      {day}
                    </Text>
                  )}
                  <Bubble
                    message={item}
                    isPending={item.isPending}
                    onHold={item.isMine && !item.isPending ? () => setRemoving(item.id) : undefined}
                    onPhoto={(image) => setViewing({ images: [image], index: 0 })}
                  />
                </>
              )
            }}
          />
        ) : (
          <View style={styles.hello}>
            <Avatar person={data.with} size={72} />
            <Text color={colors.muted}>{t("chat.hello", { name: firstName(data.with.username) })}</Text>
          </View>
        )
      ) : (
        <View style={styles.hello}>{error ? <Failed error={error} retry={refetch} /> : null}</View>
      )}
      <Composer
        value={text}
        onChange={(value) => {
          setText(value)
          if (value) tell()
        }}
        placeholder={t("chat.write")}
        onSend={send}
        onPhoto={sendPhoto}
      />
      <PhotoViewer viewing={viewing} onClose={() => setViewing(null)} />
      <Confirm
        open={Boolean(removing)}
        onClose={() => setRemoving(null)}
        title={t("chat.delete")}
        action={t("chat.deleteButton")}
        danger
        busy={remove.isPending}
        onConfirm={() => remove.send({ path: `/messages/${removing}`, method: "DELETE" })}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.paper },
  grow: { flex: 1 },
  person: { flex: 1, flexDirection: "row", alignItems: "center", gap: 11 },
  list: { width: "100%", maxWidth: 720, alignSelf: "center", gap: 7, paddingHorizontal: 16, paddingVertical: 14 },
  day: { paddingVertical: 12 },
  side: { alignSelf: "flex-start", maxWidth: "82%" },
  mine: { alignSelf: "flex-end" },
  bubble: { gap: 4, paddingHorizontal: 14, paddingTop: 9, paddingBottom: 7, borderRadius: 19 },
  theirs: { borderWidth: 1, borderColor: colors.line, borderBottomLeftRadius: 6, backgroundColor: colors.white },
  image: { width: 220, height: 220, marginHorizontal: -8, marginTop: -3, borderRadius: 14, backgroundColor: colors.wash },
  meta: { alignSelf: "flex-end", flexDirection: "row", alignItems: "center", gap: 4 },
  hello: { flex: 1, alignItems: "center", justifyContent: "center", gap: 14, padding: 24 },
})

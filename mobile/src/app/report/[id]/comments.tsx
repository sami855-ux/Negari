import { useLocalSearchParams } from "expo-router"
import { Lock, MessageSquare } from "@/components/icons"
import { useRef, useState } from "react"
import { FlatList, StyleSheet, View } from "react-native"
import Animated, { FadeInDown, LinearTransition } from "react-native-reanimated"
import { Avatar, Empty, Failed, Loading } from "@/components/bits"
import { Composer } from "@/components/composer"
import { Switch } from "@/components/field"
import { Header, OfflineBar } from "@/components/screen"
import { Text } from "@/components/text"
import { ago } from "@/lib/format"
import { useGet, useSend } from "@/lib/hooks"
import { useText } from "@/lib/i18n"
import { useReport } from "@/lib/reports"
import { useMe } from "@/lib/session"
import { colors } from "@/lib/theme"
import type { Comment } from "@/lib/types"

const Row = ({ comment }: { comment: Comment }) => {
  const { t } = useText()
  const { author, isMine, isReporter } = comment
  const role = author ? t(`role.${author.role}`) : t("role.CITIZEN")
  return (
    <Animated.View entering={FadeInDown.duration(220)} layout={LinearTransition.duration(180)} style={styles.row}>
      <Avatar person={author} size={42} />
      <View style={styles.text}>
        <View style={styles.names}>
          <Text look="label">{isMine ? t("you") : (author?.username ?? t("detail.anonymous"))}</Text>
          <Text look="small" color={colors.muted}>
            {[!isMine && !isReporter ? role : null, ago(comment.createdAt)].filter(Boolean).join(", ")}
          </Text>
        </View>
        <Text selectable>{comment.body}</Text>
        {comment.isInternal && (
          <View style={styles.internal}>
            <Lock size={13} color={colors.muted} />
            <Text look="small" color={colors.muted}>
              {t("comments.staff")}
            </Text>
          </View>
        )}
      </View>
    </Animated.View>
  )
}

export default function CommentsPage() {
  const { t } = useText()
  const me = useMe()
  const { id } = useLocalSearchParams<{ id: string }>()
  const list = useRef<FlatList<Comment>>(null)
  const report = useReport(id).data
  const { data, error, refetch } = useGet<Comment[]>(`/reports/${id}/comments`)
  const [body, setBody] = useState("")
  const [isInternal, setIsInternal] = useState(false)
  const { sendAsync, isPending } = useSend({ refresh: [`/reports/${id}`] })
  const isStaff = me.role !== "CITIZEN"

  const submit = async () => {
    await sendAsync({ path: `/reports/${id}/comments`, body: { body: body.trim(), isInternal } })
    setBody("")
  }

  return (
    <View style={styles.page}>
      <Header title={t("detail.comments")} />
      <OfflineBar />
      <FlatList
        ref={list}
        data={data}
        keyExtractor={(comment) => comment.id}
        renderItem={({ item }) => <Row comment={item} />}
        onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          report ? (
            <Text color={colors.muted} style={styles.title}>
              {report.title}
            </Text>
          ) : undefined
        }
        ListEmptyComponent={
          data ? (
            <Empty icon={MessageSquare} title={t("comments.empty")}>
              {t("comments.emptyHint")}
            </Empty>
          ) : error ? (
            <Failed error={error} retry={refetch} />
          ) : (
            <Loading count={3} />
          )
        }
      />
      <Composer value={body} onChange={setBody} placeholder={t("comments.write")} busy={isPending} onSend={submit}>
        {isStaff && (
          <View style={styles.switch}>
            <Switch label={t("comments.staff")} hint={t("comments.staffHint")} value={isInternal} onChange={setIsInternal} />
          </View>
        )}
      </Composer>
    </View>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.white },
  list: { width: "100%", maxWidth: 720, alignSelf: "center", gap: 24, paddingHorizontal: 20, paddingVertical: 14, flexGrow: 1 },
  title: { marginBottom: 2 },
  row: { flexDirection: "row", gap: 14 },
  text: { flex: 1, gap: 3 },
  names: { flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", gap: 8 },
  internal: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 2 },
  switch: { marginTop: -8 },
})

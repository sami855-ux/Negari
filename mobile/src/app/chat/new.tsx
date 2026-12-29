import { router } from "expo-router"
import { UsersRound, X } from "lucide-react-native"
import { useState } from "react"
import { FlatList, StyleSheet, View } from "react-native"
import { Avatar, Empty, Failed, Loading } from "@/components/bits"
import { IconButton } from "@/components/button"
import { SearchField } from "@/components/field"
import { Press } from "@/components/press"
import { Header, goBack } from "@/components/screen"
import { Text } from "@/components/text"
import { query } from "@/lib/api"
import { useDebounced, useGet } from "@/lib/hooks"
import { useText } from "@/lib/i18n"
import { colors } from "@/lib/theme"
import type { Contact } from "@/lib/types"

export default function NewChat() {
  const { t } = useText()
  const [q, setQ] = useState("")
  const search = useDebounced(q.trim())
  const { data, error, refetch } = useGet<Contact[]>(`/users/contacts${query({ q: search })}`)
  return (
    <View style={styles.page}>
      <Header title={t("inbox.newMessage")} back={false} right={<IconButton icon={X} label={t("close")} onPress={goBack} />} />
      <View style={styles.search}>
        <SearchField value={q} onChangeText={setQ} placeholder={t("inbox.find")} />
      </View>
      <FlatList
        data={data}
        keyExtractor={({ id }) => id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <Press depth={0.985} onPress={() => router.replace({ pathname: "/chat/[id]", params: { id: item.id } })} style={styles.row}>
            <Avatar person={item} online={item.isOnline} />
            <View style={styles.text}>
              <Text look="strong" numberOfLines={1}>
                {item.username}
              </Text>
              <Text look="small" color={colors.muted}>
                {t(`role.${item.role}`)}
              </Text>
            </View>
          </Press>
        )}
        ListEmptyComponent={
          data ? (
            <Empty icon={UsersRound} title={search ? t("inbox.nobody") : t("inbox.noMessages")}>
              {search ? undefined : t("inbox.noMessagesHint")}
            </Empty>
          ) : error ? (
            <Failed error={error} retry={refetch} />
          ) : (
            <Loading count={5} height={58} />
          )
        }
      />
    </View>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.paper },
  search: { paddingHorizontal: 20, paddingBottom: 8 },
  list: { width: "100%", maxWidth: 720, alignSelf: "center", paddingHorizontal: 20, paddingBottom: 28, gap: 2 },
  row: { minHeight: 62, flexDirection: "row", alignItems: "center", gap: 13 },
  text: { flex: 1, gap: 1 },
})

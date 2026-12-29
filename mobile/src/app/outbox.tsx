import { CircleCheck } from "lucide-react-native"
import { useState } from "react"
import { ActivityIndicator, StyleSheet, View } from "react-native"
import Animated, { FadeOut, LinearTransition } from "react-native-reanimated"
import { Empty } from "@/components/bits"
import { Button } from "@/components/button"
import { Screen } from "@/components/screen"
import { Confirm } from "@/components/sheet"
import { Text } from "@/components/text"
import { ago } from "@/lib/format"
import { type Key, explain, useText } from "@/lib/i18n"
import { useNetwork } from "@/lib/network"
import { type Parcel, discard, retry, useOutbox } from "@/lib/outbox"
import { colors } from "@/lib/theme"

export default function OutboxPage() {
  const { t } = useText()
  const { items, sending } = useOutbox()
  const isOnline = useNetwork()
  const [removing, setRemoving] = useState<Parcel | null>(null)
  return (
    <Screen title={t("offline.title")}>
      {!items.length && <Empty icon={CircleCheck} title={t("tasks.empty")} />}
      <View style={styles.list}>
        {items.map((parcel) => {
          const isSending = sending.includes(parcel.id)
          return (
            <Animated.View key={parcel.id} exiting={FadeOut.duration(160)} layout={LinearTransition.duration(200)} style={styles.card}>
              <View style={styles.row}>
                <View style={styles.text}>
                  <Text look="strong" numberOfLines={2}>
                    {parcel.title}
                  </Text>
                  <Text look="small" color={colors.muted}>
                    {t((parcel.step === "report" ? "report.new" : `do.${parcel.step}`) as Key)}, {ago(parcel.createdAt)}
                  </Text>
                </View>
                {isSending && <ActivityIndicator size="small" color={colors.muted} />}
              </View>
              <Text look="small" color={parcel.problem ? colors.danger : colors.muted}>
                {parcel.problem ? explain(parcel.problem) : t(isSending ? "offline.sending" : "offline.waiting")}
              </Text>
              <View style={styles.buttons}>
                <Button small look="quiet" disabled={isSending} onPress={() => setRemoving(parcel)}>
                  {t("offline.discardButton")}
                </Button>
                <Button small look="plain" disabled={isSending || !isOnline} onPress={() => retry(parcel.id)}>
                  {t("retry")}
                </Button>
              </View>
            </Animated.View>
          )
        })}
      </View>
      <Confirm
        open={Boolean(removing)}
        onClose={() => setRemoving(null)}
        danger
        title={t("offline.discard")}
        hint={t("offline.discardHint")}
        action={t("offline.discardButton")}
        onConfirm={() => {
          if (removing) discard(removing.id)
          setRemoving(null)
        }}
      />
    </Screen>
  )
}

const styles = StyleSheet.create({
  list: { gap: 11 },
  card: { gap: 10, padding: 16, borderWidth: 1, borderColor: colors.line, borderRadius: 18, backgroundColor: colors.white },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  text: { flex: 1, gap: 2 },
  buttons: { flexDirection: "row", justifyContent: "flex-end", gap: 6 },
})

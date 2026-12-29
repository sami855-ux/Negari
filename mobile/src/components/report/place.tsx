import { LocateFixed, MapPin, Pencil } from "@/components/icons"
import { useEffect, useEffectEvent, useState } from "react"
import { ActivityIndicator, Modal, StyleSheet, View } from "react-native"
import { KeyboardProvider } from "react-native-keyboard-controller"
import type { Draft } from "@/lib/draft"
import { useDebounced, useSend } from "@/lib/hooks"
import { useText } from "@/lib/i18n"
import { describe } from "@/lib/location"
import { useTone } from "@/lib/session"
import { colors, float } from "@/lib/theme"
import type { Report, Spot } from "@/lib/types"
import { useLocate } from "@/lib/use-locate"
import { Button } from "../button"
import { Field } from "../field"
import { type Focus, Map, StillMap } from "../map"
import { Press } from "../press"
import { Footer, Header } from "../screen"
import { Text } from "../text"

type Props = { draft: Draft; set: (values: Partial<Draft>) => void }
type Marked = Pick<Draft, "spot" | "address">
type MapProps = { draft: Marked; set: (values: Partial<Marked>) => void; onClose: () => void; onUse?: () => void; isBusy?: boolean }

/** The whole screen for the map, because a pin needs room. */
const PlaceMap = ({ draft, set, onClose, onUse = onClose, isBusy }: MapProps) => {
  const { t } = useText()
  const [focus, setFocus] = useState<Focus | null>(draft.spot && { ...draft.spot, zoom: 17 })
  const { locate, isFinding } = useLocate(({ latitude, longitude }) => {
    const spot = { latitude, longitude }
    set({ spot })
    setFocus({ ...spot, zoom: 17, animate: true })
  })
  return (
    <View style={styles.page}>
      <Header title={t("report.stepWhere")} close onBack={onClose} />
      <View style={styles.grow}>
        <Map place={draft.spot} onPlace={(spot) => set({ spot })} focus={focus} />
        <View style={styles.hint} pointerEvents="none">
          <Text look="label" center>
            {t("report.mapHint")}
          </Text>
        </View>
        <Button small look="light" icon={LocateFixed} busy={isFinding} onPress={() => locate()} style={styles.locate}>
          {t("report.locate")}
        </Button>
      </View>
      <Footer>
        <Field label={t("report.address")} placeholder={t("report.addressHint")} value={draft.address} onChangeText={(address) => set({ address })} maxLength={200} />
        <Button disabled={!draft.spot} busy={isBusy} onPress={onUse}>
          {t("report.usePlace")}
        </Button>
      </Footer>
    </View>
  )
}

/** An SMS often names only a street. Staff can mark the place once they know it. */
export const ExactPlace = ({ report, open, onClose }: { report: Report; open: boolean; onClose: () => void }) => {
  const { t } = useText()
  const { latitude, longitude, address } = report.location
  const [marked, setMarked] = useState<Marked>({ spot: { latitude, longitude }, address: address ?? "" })
  const { send, isPending } = useSend({ done: t("detail.placeSaved"), onDone: onClose, refresh: ["/reports"] })
  return (
    <Modal visible={open} animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <KeyboardProvider>
        <PlaceMap
          draft={marked}
          set={(values) => setMarked((now) => ({ ...now, ...values }))}
          onClose={onClose}
          isBusy={isPending}
          onUse={() => send({ path: `/reports/${report.id}`, method: "PATCH", body: { ...marked.spot, address: marked.address.trim() || null } })}
        />
      </KeyboardProvider>
    </Modal>
  )
}

/** The place finds itself. The map only opens when it has to be moved. */
export const Place = ({ draft, set, isFinding, locate }: Props & { isFinding: boolean; locate: () => void }) => {
  const { t } = useText()
  const tone = useTone()
  const [isOpen, setIsOpen] = useState(false)
  const { spot } = draft
  const settled = useDebounced(spot, 600)

  const name = useEffectEvent((found: Awaited<ReturnType<typeof describe>>, at: Spot) => {
    if (found && at === draft.spot) set({ city: found.city, area: found.area, ...(!draft.address && { address: found.address }) })
  })
  useEffect(() => {
    if (settled) describe(settled).then((found) => name(found, settled))
  }, [settled])

  return (
    <View>
      {spot ? (
        <Press depth={0.985} onPress={() => setIsOpen(true)} accessibilityLabel={t("report.changePlace")} style={styles.map}>
          <StillMap spot={spot} fill={tone.base} credit={{ top: 12, bottom: "auto" }} />
          <View style={styles.address}>
            <Text look="strong" numberOfLines={1} style={styles.grow}>
              {[draft.address, draft.area].filter(Boolean).join(", ") || t("place.pinned")}
            </Text>
            <Pencil size={18} color={colors.muted} />
          </View>
        </Press>
      ) : (
        <View style={styles.missing}>
          <View style={styles.row}>
            {isFinding ? <ActivityIndicator color={tone.base} /> : <MapPin size={24} color={colors.ink} />}
            <Text look="strong" style={styles.grow}>
              {t(isFinding ? "report.finding" : "report.stepWhere")}
            </Text>
          </View>
          <View style={styles.buttons}>
            <Button small look="light" icon={LocateFixed} disabled={isFinding} onPress={locate}>
              {t("report.locate")}
            </Button>
            <Button small look="light" onPress={() => setIsOpen(true)}>
              {t("report.openMap")}
            </Button>
          </View>
        </View>
      )}
      <Modal visible={isOpen} animationType="slide" onRequestClose={() => setIsOpen(false)} statusBarTranslucent navigationBarTranslucent>
        <KeyboardProvider>
          <PlaceMap draft={draft} set={set} onClose={() => setIsOpen(false)} />
        </KeyboardProvider>
      </Modal>
    </View>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.white },
  grow: { flex: 1 },
  hint: { position: "absolute", top: 12, alignSelf: "center", maxWidth: "90%", paddingHorizontal: 16, paddingVertical: 9, borderRadius: 20, backgroundColor: colors.white, boxShadow: float },
  locate: { position: "absolute", bottom: 22, alignSelf: "center", boxShadow: float },
  map: { height: 178, borderRadius: 30, overflow: "hidden", backgroundColor: colors.fill },
  address: {
    position: "absolute",
    left: 8,
    right: 8,
    bottom: 8,
    minHeight: 50,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 18,
    borderRadius: 25,
    backgroundColor: colors.white,
  },
  missing: { gap: 16, padding: 18, borderRadius: 30, backgroundColor: colors.fill },
  row: { minHeight: 28, flexDirection: "row", alignItems: "center", gap: 13 },
  buttons: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
})

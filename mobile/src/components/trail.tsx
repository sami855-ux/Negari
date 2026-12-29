import { Image } from "expo-image"
import { Check, type LucideIcon, Pause, Siren, TriangleAlert } from "@/components/icons"
import { StyleSheet, View } from "react-native"
import { dateTime, eventTitle, trailSteps } from "@/lib/format"
import { useText } from "@/lib/i18n"
import { colors, tones } from "@/lib/theme"
import type { EventType, Report, TrailEvent } from "@/lib/types"
import { Press } from "./press"
import { Text } from "./text"

const REST = "#dde2e4"
const MARKS: Partial<Record<EventType, LucideIcon>> = { ESCALATED: TriangleAlert, ALERTED: Siren, HELD: Pause }

/** What happened so far and what comes next, like the way of a parcel. */
export const Trail = ({ report, onPhoto }: { report: Report; onPhoto: (images: string[], index: number) => void }) => {
  const { t } = useText()
  const steps = trailSteps(report)
  const past: (Partial<TrailEvent> & { id: string; name: string })[] =
    report.trail?.map((event) => ({ ...event, name: eventTitle(event) })) ?? steps.filter(({ state }) => state !== "next").map(({ key, role }) => ({ id: key, name: t(key), role }))
  const ahead = report.status === "REJECTED" ? [] : steps.filter(({ state }) => state === "next")
  return (
    <View>
      {past.map(({ id, name, type, role, actor, note, images = [], createdAt }, index) => {
        const isLate = type === "ESCALATED" || type === "ALERTED"
        const color = isLate ? colors.danger : type === "HELD" ? colors.warn : role ? tones[role].base : colors.muted
        const who = [actor?.username, role && !isLate && t(`role.${role}`)].filter(Boolean).join(", ")
        const Icon = type ? (MARKS[type] ?? Check) : Check
        const isLast = index === past.length - 1 && !ahead.length
        return (
          <View key={id} style={styles.stop}>
            <View style={styles.rail}>
              <View style={[styles.mark, { backgroundColor: color }]}>
                <Icon size={15} color={colors.white} strokeWidth={3} />
              </View>
              {!isLast && <View style={[styles.line, { backgroundColor: index === past.length - 1 ? REST : color }]} />}
            </View>
            <View style={[styles.text, !isLast && styles.gap]}>
              <View style={styles.names}>
                <Text look="strong" style={styles.grow}>
                  {name}
                </Text>
                {createdAt && (
                  <Text look="small" color={colors.muted}>
                    {dateTime(createdAt)}
                  </Text>
                )}
              </View>
              {who !== "" && (
                <Text look="small" color={colors.muted}>
                  {who}
                </Text>
              )}
              {note && <Text style={styles.note}>{note}</Text>}
              {images.length > 0 && (
                <View style={styles.photos}>
                  {images.map((image, photo) => (
                    <Press key={image} onPress={() => onPhoto(images, photo)} accessibilityLabel={t("photo.view")}>
                      <Image source={image} style={styles.photo} contentFit="cover" transition={120} />
                    </Press>
                  ))}
                </View>
              )}
            </View>
          </View>
        )
      })}
      {ahead.map(({ key }, index) => {
        const isLast = index === ahead.length - 1
        return (
          <View key={key} style={styles.stop}>
            <View style={styles.rail}>
              <View style={[styles.mark, styles.open]} />
              {!isLast && <View style={[styles.line, { backgroundColor: REST }]} />}
            </View>
            <View style={[styles.text, !isLast && styles.short]}>
              <Text color={colors.muted}>{t(key)}</Text>
            </View>
          </View>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  stop: { flexDirection: "row", gap: 15 },
  rail: { width: 28, alignItems: "center" },
  mark: { width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  open: { borderWidth: 2.5, borderColor: REST, backgroundColor: colors.white },
  line: { flex: 1, width: 3, minHeight: 14, borderRadius: 2, marginVertical: 4 },
  text: { flex: 1, paddingTop: 3 },
  gap: { paddingBottom: 22 },
  short: { paddingBottom: 14 },
  names: { flexDirection: "row", alignItems: "baseline", gap: 12 },
  note: { marginTop: 6 },
  photos: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 },
  photo: { width: 76, height: 76, borderRadius: 18, backgroundColor: colors.fill },
})

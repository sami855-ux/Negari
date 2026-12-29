import { Image } from "expo-image"
import { useEffect } from "react"
import { StyleSheet, View } from "react-native"
import Animated, { FadeInDown, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from "react-native-reanimated"
import { dateTime, trailSteps } from "@/lib/format"
import { useText } from "@/lib/i18n"
import { colors, tones } from "@/lib/theme"
import type { Report, TrailEvent } from "@/lib/types"
import { Press } from "./press"
import { Text } from "./text"

const REST = "#dfe4e6"
type Travelled = Pick<Report, "status" | "worker" | "confirmedAt">

const Segment = ({ color, order, height }: { color: string | null; order: number; height: number }) => {
  const isStill = useReducedMotion()
  const fill = useSharedValue(isStill ? 1 : 0)
  useEffect(() => {
    fill.set(withDelay(150 + order * 110, withTiming(1, { duration: 320 })))
  }, [fill, order])
  const grown = useAnimatedStyle(() => ({ transform: [{ scaleX: fill.get() }] }))
  return (
    <View style={[styles.segment, { height, borderRadius: height / 2 }]}>
      {color && <Animated.View style={[styles.fill, { backgroundColor: color, borderRadius: height / 2 }, grown]} />}
    </View>
  )
}

/** One bar per step, in the color of whoever does that step. */
export const TrailBar = ({ report, animated, height = 6 }: { report: Travelled; animated?: boolean; height?: number }) => {
  const { t } = useText()
  const steps = trailSteps(report)
  const now = steps.find(({ state }) => state === "now")!
  const isStopped = report.status === "REJECTED"
  return (
    <View style={styles.bar} accessible accessibilityLabel={isStopped ? t("status.REJECTED") : t(now.key)}>
      {steps.map(({ key, role, state }, index) => {
        const color = state === "next" ? null : isStopped ? "#b3bcc1" : tones[role].base
        if (animated) return <Segment key={key} color={color} order={index} height={height} />
        return <View key={key} style={[styles.segment, { height, borderRadius: height / 2 }, color && { backgroundColor: color }]} />
      })}
    </View>
  )
}

export const TrailSteps = ({ report }: { report: Travelled }) => {
  const { t } = useText()
  const steps = trailSteps(report)
  const now = steps.findIndex(({ state }) => state === "now")
  const next = steps[now + 1]
  return (
    <View style={styles.steps}>
      <TrailBar report={report} animated height={8} />
      <View style={styles.names}>
        <Text look="label">{t(steps[now].key)}</Text>
        {next && report.status !== "REJECTED" && (
          <Text look="small" color={colors.muted}>
            {t(next.key)}
          </Text>
        )}
      </View>
    </View>
  )
}

export const Trail = ({ events, onPhoto }: { events: TrailEvent[]; onPhoto: (images: string[], index: number) => void }) => {
  const { t } = useText()
  return (
    <View>
      {events.map((event, index) => {
        const role = event.type === "ESCALATED" ? null : event.role
        const color = role ? tones[role].base : colors.danger
        const isLast = index === events.length - 1
        const who = [event.actor?.username, role && t(`role.${role}`)].filter(Boolean).join(", ")
        return (
          <Animated.View key={event.id} entering={FadeInDown.duration(260).delay(index * 50)} style={styles.event}>
            <View style={styles.rail}>
              <View style={[styles.stop, { borderColor: color, backgroundColor: isLast ? color : colors.white }]} />
              {!isLast && <View style={[styles.line, { backgroundColor: color }]} />}
            </View>
            <View style={[styles.eventText, !isLast && styles.gap]}>
              <Text look="strong">{t(`event.${event.type}`)}</Text>
              <Text look="small" color={colors.muted}>
                {[who, dateTime(event.createdAt)].filter(Boolean).join("\n")}
              </Text>
              {event.note && <Text style={styles.note}>{event.note}</Text>}
              {Boolean(event.images?.length) && (
                <View style={styles.photos}>
                  {event.images!.map((image, photo) => (
                    <Press key={image} onPress={() => onPhoto(event.images!, photo)} accessibilityLabel={t("photo.view")}>
                      <Image source={image} style={styles.photo} contentFit="cover" transition={150} />
                    </Press>
                  ))}
                </View>
              )}
            </View>
          </Animated.View>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", gap: 4 },
  segment: { flex: 1, backgroundColor: REST, overflow: "hidden" },
  fill: { flex: 1, transformOrigin: "left" },
  steps: { gap: 10 },
  names: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", gap: 12 },
  event: { flexDirection: "row", gap: 14 },
  rail: { width: 16, alignItems: "center", paddingTop: 3 },
  stop: { width: 15, height: 15, borderRadius: 8, borderWidth: 3.5 },
  line: { flex: 1, width: 2.5, borderRadius: 2, marginVertical: 3, opacity: 0.55 },
  eventText: { flex: 1, gap: 2 },
  gap: { paddingBottom: 20 },
  note: { marginTop: 5 },
  photos: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 8 },
  photo: { width: 68, height: 68, borderRadius: 12, backgroundColor: colors.wash },
})

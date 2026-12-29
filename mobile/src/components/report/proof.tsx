import { ActivityIndicator, StyleSheet, View } from "react-native"
import { distance, metersBetween } from "@/lib/format"
import { useConfig } from "@/lib/hooks"
import { useText } from "@/lib/i18n"
import { useTone } from "@/lib/session"
import { colors } from "@/lib/theme"
import type { Position, Report } from "@/lib/types"
import { Button } from "../button"
import { LocateOff, MapPin, MapPinCheck } from "../icons"
import { Text } from "../text"

export const ProofLine = ({ report: { proof, isApproximate } }: { report: Report }) => {
  const { t } = useText()
  const tone = useTone()
  if (!proof || (proof.place === "UNKNOWN" && isApproximate && !proof.isOld)) return null
  const isGood = proof.place === "AT" && !proof.isOld
  const color = isGood ? tone.base : proof.place === "UNKNOWN" ? colors.muted : colors.warn
  const Icon = isGood ? MapPinCheck : MapPin
  return (
    <View style={styles.line}>
      <Icon size={19} color={color} strokeWidth={2.2} />
      <Text look="label" color={color} style={styles.grow}>
        {[t(`proof.${proof.place}`, { distance: distance(proof.distance ?? 0) }), proof.isOld && t("proof.old")].filter(Boolean).join(". ")}
      </Text>
    </View>
  )
}

type Props = { report: Report; at: Position | null; isFinding: boolean; locate: () => void }

/** Says before sending what the photo will show about the place. */
export const Here = ({ report, at, isFinding, locate }: Props) => {
  const { t } = useText()
  const tone = useTone()
  const config = useConfig()
  if (isFinding) {
    return (
      <View style={styles.box}>
        <ActivityIndicator color={tone.base} />
        <Text look="label" style={styles.grow}>
          {t("proof.looking")}
        </Text>
      </View>
    )
  }
  if (!at) {
    return (
      <View style={styles.box}>
        <LocateOff size={21} color={colors.ink} />
        <Text look="label" style={styles.grow}>
          {t("proof.off")}
        </Text>
        <Button small look="light" onPress={locate}>
          {t("retry")}
        </Button>
      </View>
    )
  }
  if (report.isApproximate) return null
  const away = Math.max(0, metersBetween(at, report.location) - Math.min(at.accuracy, 200))
  const isHere = away <= (config?.proofRadius ?? 150)
  const Icon = isHere ? MapPinCheck : MapPin
  return (
    <View style={[styles.box, { backgroundColor: isHere ? tone.soft : colors.warnSoft }]}>
      <Icon size={21} color={isHere ? tone.base : colors.warn} strokeWidth={2.2} />
      <Text look="label" color={isHere ? tone.deep : colors.warn} style={styles.grow}>
        {isHere ? t("proof.here") : t("proof.away", { distance: distance(away) })}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  line: { flexDirection: "row", alignItems: "center", gap: 9 },
  box: { minHeight: 58, flexDirection: "row", alignItems: "center", gap: 13, paddingVertical: 12, paddingLeft: 18, paddingRight: 12, borderRadius: 26, backgroundColor: colors.fill },
})

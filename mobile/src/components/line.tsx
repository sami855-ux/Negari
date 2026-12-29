import type { ReactNode } from "react"
import { StyleSheet, View } from "react-native"
import { colors } from "@/lib/theme"
import { ChevronRight, type LucideIcon } from "./icons"
import { Press } from "./press"
import { Text } from "./text"

type Props = { icon: LucideIcon; title: string; hint?: string; onPress?: () => void; right?: ReactNode; danger?: boolean }

/** One line of a settings page. */
export const Line = ({ icon: Icon, title, hint, onPress, right, danger }: Props) => {
  const inside = (
    <>
      <View style={[styles.icon, danger && { backgroundColor: colors.dangerSoft }]}>
        <Icon size={20} color={danger ? colors.danger : colors.ink} />
      </View>
      <View style={styles.text}>
        <Text look="strong" color={danger ? colors.danger : colors.ink}>
          {title}
        </Text>
        {hint && (
          <Text look="small" color={colors.muted} numberOfLines={2}>
            {hint}
          </Text>
        )}
      </View>
      {right ?? (onPress && !danger && <ChevronRight size={20} color={colors.faint} />)}
    </>
  )
  return onPress ? (
    <Press depth={0.985} onPress={onPress} style={styles.row}>
      {inside}
    </Press>
  ) : (
    <View style={styles.row}>{inside}</View>
  )
}

const styles = StyleSheet.create({
  row: { minHeight: 64, flexDirection: "row", alignItems: "center", gap: 15, paddingVertical: 8 },
  icon: { width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center", backgroundColor: colors.fill },
  text: { flex: 1, gap: 1 },
})

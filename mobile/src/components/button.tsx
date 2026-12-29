import type { LucideIcon } from "lucide-react-native"
import { ActivityIndicator, type StyleProp, StyleSheet, View, type ViewStyle } from "react-native"
import { useTone } from "@/lib/session"
import { colors } from "@/lib/theme"
import { Press } from "./press"
import { Text } from "./text"

type Look = "primary" | "plain" | "quiet" | "danger" | "light"
type Props = {
  children: string
  onPress?: () => void
  look?: Look
  icon?: LucideIcon
  busy?: boolean
  disabled?: boolean
  small?: boolean
  style?: StyleProp<ViewStyle>
  hint?: string
}

export const Button = ({ children, onPress, look = "primary", icon: Icon, busy, disabled, small, style, hint }: Props) => {
  const tone = useTone()
  const { back, front, border } = {
    primary: { back: tone.base, front: colors.white, border: tone.base },
    plain: { back: colors.white, front: colors.ink, border: colors.line },
    quiet: { back: "transparent", front: tone.base, border: "transparent" },
    danger: { back: colors.danger, front: colors.white, border: colors.danger },
    light: { back: colors.white, front: tone.deep, border: colors.white },
  }[look]
  const isOff = disabled || busy
  return (
    <Press
      onPress={onPress}
      disabled={isOff}
      accessibilityHint={hint}
      accessibilityState={{ disabled: isOff, busy }}
      hitSlop={small ? 6 : 0}
      style={[styles.button, small && styles.small, { backgroundColor: back, borderColor: border }, disabled && !busy && styles.off, style]}
    >
      {busy ? <ActivityIndicator size="small" color={front} /> : Icon && <Icon size={small ? 17 : 20} color={front} strokeWidth={2} />}
      <Text look={small ? "label" : "strong"} color={front} numberOfLines={1} style={styles.label}>
        {children}
      </Text>
    </Press>
  )
}

type IconProps = { icon: LucideIcon; label: string; onPress?: () => void; color?: string; style?: StyleProp<ViewStyle>; size?: number; dot?: boolean; disabled?: boolean }

export const IconButton = ({ icon: Icon, label, onPress, color = colors.ink, style, size = 22, dot, disabled }: IconProps) => (
  <Press onPress={onPress} disabled={disabled} accessibilityLabel={label} hitSlop={6} depth={0.9} style={[styles.icon, disabled && styles.off, style]}>
    <Icon size={size} color={color} strokeWidth={2} />
    {dot && <View style={styles.dot} />}
  </Press>
)

const styles = StyleSheet.create({
  button: { minHeight: 52, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9, paddingHorizontal: 20, borderRadius: 14, borderWidth: 1 },
  small: { minHeight: 38, paddingHorizontal: 13, borderRadius: 10, gap: 7 },
  label: { flexShrink: 1 },
  off: { opacity: 0.45 },
  icon: { width: 42, height: 42, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  dot: { position: "absolute", top: 9, right: 9, width: 8, height: 8, borderRadius: 4, backgroundColor: colors.danger },
})

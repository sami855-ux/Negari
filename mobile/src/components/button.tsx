import type { LucideIcon } from "./icons"
import type { ReactNode } from "react"
import { ActivityIndicator, type StyleProp, StyleSheet, View, type ViewStyle } from "react-native"
import { useTone } from "@/lib/session"
import { colors, float } from "@/lib/theme"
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
}

export const Button = ({ children, onPress, look = "primary", icon: Icon, busy, disabled, small, style }: Props) => {
  const tone = useTone()
  const { back, front } = {
    primary: { back: tone.base, front: colors.white },
    plain: { back: colors.fill, front: colors.ink },
    quiet: { back: "transparent", front: tone.base },
    danger: { back: colors.danger, front: colors.white },
    light: { back: colors.white, front: colors.ink },
  }[look]
  const isOff = disabled || busy
  return (
    <Press
      onPress={onPress}
      disabled={isOff}
      accessibilityState={{ disabled: isOff, busy }}
      hitSlop={small ? 6 : 0}
      style={[styles.button, small && styles.small, look === "quiet" && small && styles.bare, { backgroundColor: back }, disabled && !busy && styles.off, style]}
    >
      {busy ? <ActivityIndicator size="small" color={front} /> : Icon && <Icon size={small ? 17 : 20} color={front} strokeWidth={2.2} />}
      <Text look={small ? "label" : "strong"} color={front} numberOfLines={1} style={styles.label}>
        {children}
      </Text>
    </Press>
  )
}

type IconProps = {
  icon: LucideIcon
  label: string
  onPress?: () => void
  look?: "bare" | "fill" | "float"
  color?: string
  style?: StyleProp<ViewStyle>
  size?: number
  disabled?: boolean
}

export const IconButton = ({ icon: Icon, label, onPress, look = "bare", color = colors.ink, style, size = 21, disabled }: IconProps) => (
  <Press onPress={onPress} disabled={disabled} accessibilityLabel={label} hitSlop={6} depth={0.9} style={[styles.icon, look !== "bare" && styles[look], disabled && styles.off, style]}>
    <Icon size={size} color={color} strokeWidth={2.2} />
  </Press>
)

/** Round buttons that sit next to each other. */
export const Icons = ({ children }: { children: ReactNode }) => <View style={styles.icons}>{children}</View>

const styles = StyleSheet.create({
  button: { minHeight: 56, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9, paddingHorizontal: 24, borderRadius: 28 },
  small: { minHeight: 40, paddingHorizontal: 16, borderRadius: 20, gap: 7 },
  bare: { paddingHorizontal: 8 },
  label: { flexShrink: 1 },
  off: { opacity: 0.4 },
  icon: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  fill: { backgroundColor: colors.fill },
  float: { backgroundColor: colors.white, boxShadow: float },
  icons: { flexDirection: "row", alignItems: "center", gap: 8 },
})

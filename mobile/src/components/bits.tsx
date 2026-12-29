import { Image } from "expo-image"
import type { LucideIcon } from "lucide-react-native"
import { CircleAlert, Construction, Droplet, Lightbulb, ShieldAlert, Star, Trash2, TreePine, TriangleAlert, WifiOff, Zap } from "lucide-react-native"
import { type ReactNode, createElement, useEffect } from "react"
import { type StyleProp, StyleSheet, View, type ViewStyle } from "react-native"
import Animated, { FadeInDown, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated"
import { useText } from "@/lib/i18n"
import { colors, statusColors, tones } from "@/lib/theme"
import type { Category, Person, Report, Role, Severity, Status } from "@/lib/types"
import { Button } from "./button"
import { Press } from "./press"
import { Text } from "./text"

export const Card = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[styles.card, style]}>{children}</View>

/** Parts of a page come in one after the other. */
export const Rise = ({ order = 0, children, style }: { order?: number; children: ReactNode; style?: StyleProp<ViewStyle> }) => (
  <Animated.View entering={FadeInDown.duration(320).delay(order * 60)} style={style}>
    {children}
  </Animated.View>
)

export const SectionTitle = ({ children, action, onPress }: { children: string; action?: string; onPress?: () => void }) => (
  <View style={styles.section}>
    <Text look="heading" style={styles.grow} accessibilityRole="header">
      {children}
    </Text>
    {action && (
      <Button small look="quiet" onPress={onPress} style={styles.sectionAction}>
        {action}
      </Button>
    )}
  </View>
)

const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("")

export const Avatar = ({ person, size = 40, online }: { person: Pick<Person, "username" | "profilePicture" | "role"> | null; size?: number; online?: boolean }) => {
  const tone = person ? tones[person.role] : { soft: colors.wash, deep: colors.muted }
  return (
    <View style={{ width: size, height: size }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {person?.profilePicture ? (
        <Image source={person.profilePicture} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.wash }} contentFit="cover" transition={150} />
      ) : (
        <View style={[styles.initials, { width: size, height: size, borderRadius: size / 2, backgroundColor: tone.soft }]}>
          <Text look="label" color={tone.deep} style={{ fontSize: size * 0.36, lineHeight: size * 0.5 }} maxFontSizeMultiplier={1}>
            {person ? initials(person.username) : "?"}
          </Text>
        </View>
      )}
      {online && <View style={styles.online} />}
    </View>
  )
}

export const RoleTag = ({ role }: { role: Role }) => {
  const { t } = useText()
  return (
    <View style={styles.tag}>
      <View style={[styles.dot, { backgroundColor: tones[role].base }]} />
      <Text look="small" color={colors.muted}>
        {t(`role.${role}`)}
      </Text>
    </View>
  )
}

export const StatusTag = ({ status }: { status: Status }) => {
  const { t } = useText()
  const isHollow = status === "NEEDS_MORE_INFO"
  return (
    <View style={styles.tag}>
      <View style={[styles.dot, isHollow ? { borderWidth: 2.5, borderColor: statusColors[status] } : { backgroundColor: statusColors[status] }]} />
      <Text look="label">{t(`status.${status}`)}</Text>
    </View>
  )
}

export const SeverityTag = ({ severity }: { severity: Severity }) => {
  const { t } = useText()
  const isHigh = severity === "HIGH" || severity === "CRITICAL"
  return (
    <View style={styles.tag}>
      {isHigh && <TriangleAlert size={15} color={severity === "CRITICAL" ? colors.danger : colors.ink} />}
      <Text look="label" color={severity === "CRITICAL" ? colors.danger : isHigh ? colors.ink : colors.muted}>
        {t("detail.severity", { level: t(`severity.${severity}`) })}
      </Text>
    </View>
  )
}

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  construction: Construction,
  trash: Trash2,
  droplet: Droplet,
  lightbulb: Lightbulb,
  zap: Zap,
  shield: ShieldAlert,
  tree: TreePine,
}

export const CategoryMark = ({ category, size = 44 }: { category: Pick<Category, "icon" | "color"> | null; size?: number }) => {
  const color = category?.color ?? colors.muted
  return (
    <View style={[styles.mark, { width: size, height: size, borderRadius: size * 0.27, backgroundColor: `${color}1a` }]}>
      {createElement(CATEGORY_ICONS[category?.icon ?? ""] ?? CircleAlert, { size: size * 0.46, color, strokeWidth: 2 })}
    </View>
  )
}

export const Thumb = ({ report, size = 56 }: { report: Pick<Report, "images" | "category">; size?: number }) =>
  report.images[0] ? (
    <Image source={report.images[0]} style={{ width: size, height: size, borderRadius: size * 0.22, backgroundColor: colors.wash }} contentFit="cover" transition={150} />
  ) : (
    <CategoryMark category={report.category} size={size} />
  )

export const Stars = ({ value, onChange, size = 20 }: { value: number; onChange?: (value: number) => void; size?: number }) => {
  const { t, tn } = useText()
  const stars = [1, 2, 3, 4, 5]
  if (!onChange) {
    return (
      <View style={styles.stars} accessible accessibilityLabel={tn("do.stars", value)}>
        {stars.map((star) => (
          <Star key={star} size={size} color={star <= value ? colors.star : "#c3cbd0"} fill={star <= value ? colors.star : "transparent"} />
        ))}
      </View>
    )
  }
  return (
    <View style={[styles.stars, styles.rating]} accessibilityRole="radiogroup" accessibilityLabel={t("do.confirm.title")}>
      {stars.map((star) => (
        <Press key={star} depth={0.8} onPress={() => onChange(star)} accessibilityRole="radio" accessibilityState={{ checked: value === star }} accessibilityLabel={tn("do.stars", star)} hitSlop={4}>
          <Star size={size} strokeWidth={1.6} color={star <= value ? colors.star : "#b9c2c7"} fill={star <= value ? colors.star : "transparent"} />
        </Press>
      ))}
    </View>
  )
}

export const Empty = ({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children?: string }) => (
  <View style={styles.empty}>
    <Icon size={30} color={colors.faint} strokeWidth={1.6} />
    <Text look="heading" center>
      {title}
    </Text>
    {children && (
      <Text color={colors.muted} center style={styles.emptyText}>
        {children}
      </Text>
    )}
  </View>
)

export const Failed = ({ error, retry }: { error: unknown; retry: () => void }) => {
  const { t } = useText()
  const isOffline = (error as { code?: string })?.code === "OFFLINE"
  return (
    <View style={styles.empty}>
      {createElement(isOffline ? WifiOff : TriangleAlert, { size: 30, color: colors.faint, strokeWidth: 1.6 })}
      <Text look="heading" center>
        {t("error.title")}
      </Text>
      <Text color={colors.muted} center style={styles.emptyText}>
        {isOffline ? t("error.OFFLINE") : t("error.FAILED")}
      </Text>
      <Button small look="plain" onPress={retry}>
        {t("retry")}
      </Button>
    </View>
  )
}

export const Skeleton = ({ height, style }: { height: number; style?: StyleProp<ViewStyle> }) => {
  const glow = useSharedValue(1)
  useEffect(() => {
    glow.set(withRepeat(withTiming(0.45, { duration: 750 }), -1, true))
  }, [glow])
  const pulse = useAnimatedStyle(() => ({ opacity: glow.get() }))
  return <Animated.View style={[styles.skeleton, { height }, pulse, style]} />
}

export const Loading = ({ count = 3, height = 118 }: { count?: number; height?: number }) => (
  <View style={styles.loading} accessibilityRole="progressbar">
    {Array.from({ length: count }, (_, index) => (
      <Skeleton key={index} height={height} />
    ))}
  </View>
)

export const Badge = ({ count, color }: { count: number; color: string }) =>
  count > 0 ? (
    <View style={[styles.badge, { backgroundColor: color }]}>
      <Text look="tiny" color={colors.white} maxFontSizeMultiplier={1.1}>
        {count > 99 ? "99+" : count}
      </Text>
    </View>
  ) : null

const styles = StyleSheet.create({
  grow: { flex: 1 },
  card: { borderWidth: 1, borderColor: colors.line, borderRadius: 18, backgroundColor: colors.white, padding: 18 },
  section: { minHeight: 38, flexDirection: "row", alignItems: "center", gap: 8 },
  sectionAction: { marginRight: -12 },
  initials: { alignItems: "center", justifyContent: "center" },
  online: { position: "absolute", right: 0, bottom: 0, width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: colors.white, backgroundColor: "#1f9d61" },
  tag: { flexDirection: "row", alignItems: "center", gap: 7 },
  dot: { width: 9, height: 9, borderRadius: 5 },
  mark: { alignItems: "center", justifyContent: "center" },
  stars: { flexDirection: "row", gap: 3 },
  rating: { gap: 8, justifyContent: "center" },
  empty: { alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 36, paddingHorizontal: 24 },
  emptyText: { maxWidth: 300, marginBottom: 6 },
  skeleton: { borderRadius: 16, backgroundColor: "#e6eaec" },
  loading: { gap: 12 },
  badge: { minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 5, alignItems: "center", justifyContent: "center" },
})

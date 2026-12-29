import { Image } from "expo-image"
import { CircleAlert, Construction, Droplet, Lightbulb, type LucideIcon, ShieldAlert, Star, Trash2, TreePine, TriangleAlert, WifiOff, Zap } from "@/components/icons"
import { type ReactNode, createElement, useEffect } from "react"
import { type StyleProp, StyleSheet, View, type ViewStyle } from "react-native"
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated"
import { useText } from "@/lib/i18n"
import { colors, statusColors, tones } from "@/lib/theme"
import type { Category, Person, Report, Role, Severity, Status } from "@/lib/types"
import { Button } from "./button"
import { Press } from "./press"
import { Text } from "./text"

export const Card = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[styles.card, style]}>{children}</View>

export const Section = ({ title, action, onPress, children, style }: { title: string; action?: string; onPress?: () => void; children: ReactNode; style?: StyleProp<ViewStyle> }) => (
  <View style={[styles.section, style]}>
    <View style={styles.sectionTop}>
      <Text look="heading" style={styles.grow} accessibilityRole="header">
        {title}
      </Text>
      {action && (
        <Button small look="quiet" onPress={onPress} style={styles.sectionAction}>
          {action}
        </Button>
      )}
    </View>
    {children}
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
  const tone = person ? tones[person.role] : { soft: colors.fill, deep: colors.muted }
  return (
    <View style={{ width: size, height: size }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {person?.profilePicture ? (
        <Image source={person.profilePicture} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.fill }} contentFit="cover" transition={150} />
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

export const StatusTag = ({ status, small, isHeld }: { status: Status; small?: boolean; isHeld?: boolean }) => {
  const { t } = useText()
  const isHollow = status === "NEEDS_MORE_INFO"
  const color = isHeld ? colors.warn : statusColors[status]
  return (
    <View style={styles.tag}>
      <View style={[styles.dot, isHollow ? { borderWidth: 2.5, borderColor: color } : { backgroundColor: color }]} />
      <Text look={small ? "small" : "label"} color={small ? colors.muted : colors.ink} numberOfLines={1}>
        {t(isHeld ? "status.HELD" : `status.${status}`)}
      </Text>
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
export const categoryIcon = (category: Pick<Category, "icon"> | null) => CATEGORY_ICONS[category?.icon ?? ""] ?? CircleAlert

/** The first photo, or a sign for the kind of problem. Color is kept for the people, so the sign has none. */
export const Thumb = ({ report, size = 56, radius = size * 0.3 }: { report: Pick<Report, "images" | "category">; size?: number; radius?: number }) => {
  const shape = { width: size, height: size, borderRadius: radius }
  if (report.images[0]) return <Image source={report.images[0]} style={[styles.thumb, shape]} contentFit="cover" transition={120} recyclingKey={report.images[0]} />
  return <View style={[styles.thumb, shape]}>{createElement(categoryIcon(report.category), { size: size * 0.44, color: colors.ink, strokeWidth: 1.9 })}</View>
}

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

export const Empty = ({ icon: Icon, title, children, action }: { icon: LucideIcon; title: string; children?: string; action?: ReactNode }) => (
  <View style={styles.empty}>
    <View style={styles.emptyIcon}>
      <Icon size={28} color={colors.muted} strokeWidth={1.8} />
    </View>
    <Text look="heading" center>
      {title}
    </Text>
    {children && (
      <Text color={colors.muted} center style={styles.emptyText}>
        {children}
      </Text>
    )}
    {action}
  </View>
)

export const Failed = ({ error, retry }: { error: unknown; retry: () => void }) => {
  const { t } = useText()
  const isOffline = (error as { code?: string })?.code === "OFFLINE"
  return (
    <Empty
      icon={isOffline ? WifiOff : TriangleAlert}
      title={t("error.title")}
      action={
        <Button small look="plain" onPress={retry}>
          {t("retry")}
        </Button>
      }
    >
      {isOffline ? t("error.OFFLINE") : t("error.FAILED")}
    </Empty>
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

/** The shape of a list while it loads. */
export const Loading = ({ count = 4 }: { count?: number }) => (
  <View style={styles.loading} accessibilityRole="progressbar">
    {Array.from({ length: count }, (_, index) => (
      <View key={index} style={styles.loadingRow}>
        <Skeleton height={62} style={styles.loadingMark} />
        <View style={styles.loadingText}>
          <Skeleton height={15} style={{ width: `${82 - (index % 3) * 14}%` }} />
          <Skeleton height={12} style={{ width: "46%" }} />
        </View>
      </View>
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
  card: { borderRadius: 26, backgroundColor: colors.fill, padding: 20 },
  section: { gap: 6 },
  sectionTop: { minHeight: 40, flexDirection: "row", alignItems: "center", gap: 8 },
  sectionAction: { marginRight: -8 },
  initials: { alignItems: "center", justifyContent: "center" },
  online: { position: "absolute", right: 0, bottom: 0, width: 13, height: 13, borderRadius: 7, borderWidth: 2.5, borderColor: colors.white, backgroundColor: "#1f9d61" },
  tag: { flexDirection: "row", alignItems: "center", gap: 7, flexShrink: 1 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  thumb: { alignItems: "center", justifyContent: "center", backgroundColor: colors.fill },
  stars: { flexDirection: "row", gap: 3 },
  rating: { gap: 10, justifyContent: "center" },
  empty: { alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 34, paddingHorizontal: 20 },
  emptyIcon: { width: 68, height: 68, borderRadius: 34, alignItems: "center", justifyContent: "center", marginBottom: 6, backgroundColor: colors.fill },
  emptyText: { maxWidth: 290, marginBottom: 8 },
  skeleton: { borderRadius: 10, backgroundColor: "#ebeeef" },
  loading: { gap: 22, paddingVertical: 10 },
  loadingRow: { flexDirection: "row", alignItems: "center", gap: 15 },
  loadingMark: { width: 62, borderRadius: 31 },
  loadingText: { flex: 1, gap: 9 },
  badge: { minWidth: 19, height: 19, borderRadius: 10, paddingHorizontal: 5, alignItems: "center", justifyContent: "center" },
})

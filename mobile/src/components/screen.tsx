import { router } from "expo-router"
import { ChevronLeft, CloudOff } from "lucide-react-native"
import type { ReactElement, ReactNode } from "react"
import { RefreshControl, StyleSheet, View } from "react-native"
import { KeyboardAwareScrollView, KeyboardStickyView } from "react-native-keyboard-controller"
import Animated, { FadeInDown, FadeOutUp, LinearTransition } from "react-native-reanimated"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { useText } from "@/lib/i18n"
import { useNetwork } from "@/lib/network"
import { useSession, useTone } from "@/lib/session"
import { colors } from "@/lib/theme"
import { IconButton } from "./button"
import { Text } from "./text"

export const goBack = () => (router.canGoBack() ? router.back() : router.replace("/"))

export const OfflineBar = () => {
  const { t } = useText()
  const { me } = useSession()
  if (useNetwork()) return null
  return (
    <Animated.View entering={FadeInDown.duration(200)} exiting={FadeOutUp.duration(150)} style={styles.offline}>
      <CloudOff size={15} color={colors.white} />
      <Text look="small" color={colors.white}>
        {t(me ? "offline.banner" : "offline.short")}
      </Text>
    </Animated.View>
  )
}

type HeaderProps = { title?: string; right?: ReactNode; onBack?: () => void; back?: boolean; children?: ReactNode }

export const Header = ({ title, right, onBack = goBack, back = true, children }: HeaderProps) => {
  const { t } = useText()
  const { top } = useSafeAreaInsets()
  return (
    <View style={[styles.header, { paddingTop: top + 6 }]}>
      <View style={styles.bar}>
        {back && <IconButton icon={ChevronLeft} label={t("back")} size={26} onPress={onBack} style={styles.back} />}
        {title && (
          <Text look="heading" numberOfLines={1} style={styles.title} accessibilityRole="header">
            {title}
          </Text>
        )}
        {children}
        {right}
      </View>
    </View>
  )
}

/** The big title at the top of a tab. */
export const TabHeader = ({ title, note, right }: { title: string; note?: string; right?: ReactNode }) => {
  const { top } = useSafeAreaInsets()
  return (
    <View style={[styles.tabHeader, { paddingTop: top + 14 }]}>
      <View style={styles.tabTitle}>
        <Text look="title" accessibilityRole="header">
          {title}
        </Text>
        {note && (
          <Text look="small" color={colors.muted}>
            {note}
          </Text>
        )}
      </View>
      {right}
    </View>
  )
}

/** Stays above the keyboard and within reach of the thumb. */
export const Footer = ({ children }: { children: ReactNode }) => {
  const { bottom } = useSafeAreaInsets()
  return (
    <KeyboardStickyView offset={{ closed: 0, opened: bottom }}>
      <Animated.View layout={LinearTransition.duration(180)} style={[styles.footer, { paddingBottom: Math.max(bottom, 14) }]}>
        {children}
      </Animated.View>
    </KeyboardStickyView>
  )
}

type ScreenProps = {
  title?: string
  right?: ReactNode
  onBack?: () => void
  header?: ReactElement | null
  footer?: ReactNode
  children: ReactNode
  pull?: { refreshing: boolean; onRefresh: () => void }
}

export const Screen = ({ title, right, onBack, header, footer, children, pull }: ScreenProps) => {
  const tone = useTone()
  const { bottom } = useSafeAreaInsets()
  return (
    <View style={styles.screen}>
      {header === undefined ? <Header title={title} right={right} onBack={onBack} /> : header}
      <OfflineBar />
      <KeyboardAwareScrollView
        bottomOffset={footer ? 110 : 28}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingBottom: footer ? 28 : bottom + 32 }]}
        refreshControl={pull && <RefreshControl {...pull} tintColor={tone.base} colors={[tone.base]} />}
      >
        {children}
      </KeyboardAwareScrollView>
      {footer && <Footer>{footer}</Footer>}
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  header: { backgroundColor: colors.paper, paddingHorizontal: 12, paddingBottom: 6 },
  bar: { minHeight: 46, flexDirection: "row", alignItems: "center", gap: 4 },
  back: { marginLeft: -4 },
  title: { flex: 1, paddingHorizontal: 4 },
  tabHeader: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 20, paddingBottom: 14, backgroundColor: colors.paper },
  tabTitle: { flex: 1, gap: 2 },
  content: { flexGrow: 1, width: "100%", maxWidth: 720, alignSelf: "center", paddingHorizontal: 20, paddingTop: 8, gap: 20 },
  footer: { gap: 10, paddingTop: 14, paddingHorizontal: 20, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.white },
  offline: { flexDirection: "row", alignItems: "center", alignSelf: "center", gap: 8, marginTop: 10, marginBottom: 4, paddingVertical: 7, paddingHorizontal: 14, borderRadius: 11, backgroundColor: colors.muted },
})

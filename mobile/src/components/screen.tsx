import { router, useScrollToTop } from "expo-router"
import { ArrowLeft, CloudOff, X } from "@/components/icons"
import { type ComponentRef, type ReactElement, type ReactNode, type Ref, useRef } from "react"
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native"
import { KeyboardAwareScrollView, type KeyboardAwareScrollViewRef, KeyboardStickyView } from "react-native-keyboard-controller"
import Animated, { FadeInDown, FadeOutUp, LinearTransition } from "react-native-reanimated"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { getToken } from "@/lib/api"
import { useText } from "@/lib/i18n"
import { useNetwork } from "@/lib/network"
import { useSession, useTone } from "@/lib/session"
import { colors } from "@/lib/theme"
import { IconButton } from "./button"
import { useDock } from "./dock"
import { Text } from "./text"

/** Welcome and home share the address "/", so a page opened by a link says which of them it means. */
export const goBack = () => (router.canGoBack() ? router.back() : router.replace(getToken() ? "/(tabs)" : "/(auth)"))

export const OfflineBar = () => {
  const { t } = useText()
  const { me } = useSession()
  if (useNetwork()) return null
  return (
    <Animated.View entering={FadeInDown.duration(180)} exiting={FadeOutUp.duration(140)} style={styles.offline}>
      <CloudOff size={16} color={colors.white} />
      <Text look="label" color={colors.white}>
        {t(me ? "offline.banner" : "offline.short")}
      </Text>
    </Animated.View>
  )
}

type HeaderProps = { title?: string; right?: ReactNode; onBack?: () => void; close?: boolean; children?: ReactNode }

export const Header = ({ title, right, onBack = goBack, close, children }: HeaderProps) => {
  const { t } = useText()
  const { top } = useSafeAreaInsets()
  return (
    <View style={[styles.header, { paddingTop: top + 8 }]}>
      <IconButton look="fill" icon={close ? X : ArrowLeft} label={t(close ? "close" : "back")} onPress={onBack} />
      {title ? (
        <Text look="heading" numberOfLines={1} style={styles.grow} accessibilityRole="header">
          {title}
        </Text>
      ) : (
        !children && <View style={styles.grow} />
      )}
      {children}
      {right}
    </View>
  )
}

/** Keeps the clock readable while a tab scrolls below it. */
const Shade = () => <View style={[styles.shade, { height: useSafeAreaInsets().top }]} pointerEvents="none" />

/** The big title at the top of a tab. */
export const TabTitle = ({ title, note, right }: { title: string; note?: string; right?: ReactNode }) => (
  <View style={styles.tabTitle}>
    <View style={styles.grow}>
      {note && (
        <Text look="label" color={colors.muted}>
          {note}
        </Text>
      )}
      <Text look="display" accessibilityRole="header">
        {title}
      </Text>
    </View>
    {right}
  </View>
)

export type ScrollPage = ComponentRef<typeof ScrollView>
type Pull = { refreshing: boolean; onRefresh: () => void }

export const useTabPage = (pull?: Pull) => {
  const tone = useTone()
  const { top } = useSafeAreaInsets()
  const paddingBottom = useDock()
  return {
    showsVerticalScrollIndicator: false,
    refreshControl: pull && <RefreshControl {...pull} tintColor={tone.base} colors={[tone.base]} progressViewOffset={top} />,
    contentContainerStyle: [styles.tabContent, { paddingTop: top + 18, paddingBottom }],
  }
}

export const TabFrame = ({ children }: { children: ReactNode }) => (
  <View style={styles.screen}>
    {children}
    <Shade />
  </View>
)

export const TabPage = ({ pull, children }: { pull?: Pull; children: ReactNode }) => {
  const list = useRef<ScrollPage>(null)
  useScrollToTop(list)
  return (
    <TabFrame>
      <ScrollView ref={list} {...useTabPage(pull)}>
        <View style={styles.parts}>{children}</View>
      </ScrollView>
    </TabFrame>
  )
}

/** Stays above the keyboard and within reach of the thumb. */
export const Footer = ({ children }: { children: ReactNode }) => {
  const { bottom } = useSafeAreaInsets()
  return (
    <KeyboardStickyView offset={{ closed: 0, opened: bottom }}>
      <Animated.View layout={LinearTransition.duration(160)} style={[styles.footer, { paddingBottom: Math.max(bottom, 16) }]}>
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
  pull?: Pull
  ref?: Ref<ScrollPage>
}

export const Screen = ({ title, right, onBack, header, footer, children, pull, ref }: ScreenProps) => {
  const tone = useTone()
  const { bottom } = useSafeAreaInsets()
  return (
    <View style={styles.screen}>
      {header === undefined ? <Header title={title} right={right} onBack={onBack} /> : header}
      <OfflineBar />
      <KeyboardAwareScrollView
        ref={ref as Ref<KeyboardAwareScrollViewRef>}
        bottomOffset={footer ? 110 : 28}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingBottom: footer ? 24 : bottom + 32 }]}
        refreshControl={pull && <RefreshControl {...pull} tintColor={tone.base} colors={[tone.base]} />}
      >
        {children}
      </KeyboardAwareScrollView>
      {footer && <Footer>{footer}</Footer>}
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  grow: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 20, paddingBottom: 10, backgroundColor: colors.white },
  shade: { position: "absolute", top: 0, left: 0, right: 0, backgroundColor: "rgba(255, 255, 255, 0.94)" },
  tabTitle: { flexDirection: "row", alignItems: "flex-end", gap: 12 },
  tabContent: { width: "100%", maxWidth: 720, alignSelf: "center", paddingHorizontal: 20, flexGrow: 1 },
  parts: { gap: 28 },
  content: { flexGrow: 1, width: "100%", maxWidth: 720, alignSelf: "center", paddingHorizontal: 20, paddingTop: 10, gap: 24 },
  footer: { gap: 10, paddingTop: 10, paddingHorizontal: 20, backgroundColor: colors.white },
  offline: { flexDirection: "row", alignItems: "center", alignSelf: "center", gap: 9, marginVertical: 6, paddingVertical: 9, paddingHorizontal: 16, borderRadius: 20, backgroundColor: colors.ink },
})

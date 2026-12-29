import type { LucideIcon } from "./icons"
import type { ReactNode } from "react"
import { Modal, Pressable, StyleSheet, View } from "react-native"
import Animated, { FadeIn, SlideInDown } from "react-native-reanimated"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { useText } from "@/lib/i18n"
import { colors } from "@/lib/theme"
import { Button } from "./button"
import { Press } from "./press"
import { Text } from "./text"

type SheetProps = { open: boolean; onClose: () => void; title?: string; hint?: string; children?: ReactNode }

export const Sheet = ({ open, onClose, title, hint, children }: SheetProps) => {
  const { t } = useText()
  const { bottom } = useSafeAreaInsets()
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <View style={styles.place}>
        <Animated.View entering={FadeIn.duration(140)} style={StyleSheet.absoluteFill}>
          <Pressable style={styles.shade} onPress={onClose} accessibilityLabel={t("close")} />
        </Animated.View>
        <Animated.View entering={SlideInDown.duration(220)} style={[styles.sheet, { marginBottom: Math.max(bottom, 10) }]} accessibilityViewIsModal>
          {title && (
            <View style={styles.head}>
              <Text look="heading">{title}</Text>
              {hint && <Text color={colors.muted}>{hint}</Text>}
            </View>
          )}
          {children}
        </Animated.View>
      </View>
    </Modal>
  )
}

export const SheetItem = ({ icon: Icon, children, onPress, danger }: { icon?: LucideIcon; children: string; onPress: () => void; danger?: boolean }) => (
  <Press depth={0.985} onPress={onPress} style={styles.item}>
    {Icon && (
      <View style={[styles.icon, danger && { backgroundColor: colors.dangerSoft }]}>
        <Icon size={20} color={danger ? colors.danger : colors.ink} />
      </View>
    )}
    <Text look="strong" color={danger ? colors.danger : colors.ink} style={styles.grow}>
      {children}
    </Text>
  </Press>
)

type ConfirmProps = Omit<SheetProps, "children"> & { action: string; onConfirm: () => void; busy?: boolean; danger?: boolean; children?: ReactNode }

export const Confirm = ({ action, onConfirm, busy, danger, children, ...sheet }: ConfirmProps) => {
  const { t } = useText()
  return (
    <Sheet {...sheet}>
      {children}
      <View style={styles.buttons}>
        <Button look="plain" onPress={sheet.onClose} style={styles.grow}>
          {t("cancel")}
        </Button>
        <Button look={danger ? "danger" : "primary"} busy={busy} onPress={onConfirm} style={styles.grow}>
          {action}
        </Button>
      </View>
    </Sheet>
  )
}

const styles = StyleSheet.create({
  place: { flex: 1, justifyContent: "flex-end" },
  grow: { flex: 1 },
  shade: { flex: 1, backgroundColor: "rgba(15, 18, 20, 0.45)" },
  sheet: { width: "auto", maxWidth: 520, alignSelf: "center", minWidth: "94%", gap: 16, marginHorizontal: 10, padding: 22, borderRadius: 32, backgroundColor: colors.white },
  head: { gap: 5 },
  item: { minHeight: 60, flexDirection: "row", alignItems: "center", gap: 14 },
  icon: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: colors.fill },
  buttons: { flexDirection: "row", gap: 10, marginTop: 4 },
})

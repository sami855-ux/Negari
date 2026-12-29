import type { LucideIcon } from "lucide-react-native"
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
        <Animated.View entering={FadeIn.duration(180)} style={StyleSheet.absoluteFill}>
          <Pressable style={styles.shade} onPress={onClose} accessibilityLabel={t("close")} />
        </Animated.View>
        <Animated.View entering={SlideInDown.duration(260)} style={[styles.sheet, { paddingBottom: bottom + 18 }]} accessibilityViewIsModal>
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

export const SheetItem = ({ icon: Icon, children, onPress, danger, checked }: { icon?: LucideIcon; children: string; onPress: () => void; danger?: boolean; checked?: boolean }) => (
  <Press onPress={onPress} style={styles.item} accessibilityState={{ selected: checked }}>
    {Icon && <Icon size={21} color={danger ? colors.danger : colors.ink} />}
    <Text look="strong" color={danger ? colors.danger : colors.ink}>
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
        <Button look="plain" onPress={sheet.onClose} style={styles.half}>
          {t("cancel")}
        </Button>
        <Button look={danger ? "danger" : "primary"} busy={busy} onPress={onConfirm} style={styles.half}>
          {action}
        </Button>
      </View>
    </Sheet>
  )
}

const styles = StyleSheet.create({
  place: { flex: 1, justifyContent: "flex-end" },
  shade: { flex: 1, backgroundColor: "rgba(20, 24, 27, 0.42)" },
  sheet: { width: "100%", maxWidth: 560, alignSelf: "center", gap: 14, paddingTop: 22, paddingHorizontal: 20, borderTopLeftRadius: 24, borderTopRightRadius: 24, backgroundColor: colors.white },
  head: { gap: 5, marginBottom: 2 },
  item: { minHeight: 52, flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 4 },
  buttons: { flexDirection: "row", gap: 10, marginTop: 4 },
  half: { flex: 1 },
})

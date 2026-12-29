import { ArrowUp, ImagePlus } from "@/components/icons"
import type { ReactNode } from "react"
import { Platform, StyleSheet, TextInput, View } from "react-native"
import { useText } from "@/lib/i18n"
import { useTone } from "@/lib/session"
import { colors, fonts, noOutline } from "@/lib/theme"
import { IconButton } from "./button"
import { Press } from "./press"
import { Footer } from "./screen"

type Props = {
  value: string
  onChange: (value: string) => void
  onSend: () => void
  onPhoto?: () => void
  placeholder: string
  busy?: boolean
  ready?: boolean
  children?: ReactNode
}

export const Composer = ({ value, onChange, onSend, onPhoto, placeholder, busy, ready = value.trim() !== "", children }: Props) => {
  const { t } = useText()
  const tone = useTone()
  const isReady = ready && !busy
  return (
    <Footer>
      {children}
      <View style={styles.row}>
        {onPhoto && <IconButton look="fill" icon={ImagePlus} label={t("chat.addPhoto")} onPress={onPhoto} style={styles.photo} />}
        <TextInput
          value={value}
          onChangeText={onChange}
          placeholder={placeholder}
          placeholderTextColor={colors.faint}
          accessibilityLabel={placeholder}
          selectionColor={tone.base}
          multiline
          rows={Platform.OS === "web" ? 1 : undefined}
          maxLength={2000}
          style={styles.input}
        />
        <Press
          depth={0.88}
          onPress={onSend}
          disabled={!isReady}
          accessibilityLabel={t("send")}
          accessibilityState={{ disabled: !isReady, busy }}
          style={[styles.send, { backgroundColor: isReady ? tone.base : "#c6cdd0" }]}
        >
          <ArrowUp size={22} color={colors.white} strokeWidth={2.6} />
        </Press>
      </View>
    </Footer>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "flex-end", gap: 8 },
  photo: { width: 48, height: 48, borderRadius: 24 },
  input: {
    flex: 1,
    minHeight: 48,
    maxHeight: 132,
    paddingHorizontal: 18,
    paddingTop: 13,
    paddingBottom: 13,
    borderRadius: 24,
    backgroundColor: colors.fill,
    fontFamily: fonts.regular,
    fontSize: 16,
    lineHeight: 21,
    color: colors.ink,
    ...noOutline,
  },
  send: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center" },
})

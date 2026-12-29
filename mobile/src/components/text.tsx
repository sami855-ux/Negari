import { Text as NativeText, StyleSheet, type TextProps } from "react-native"
import { useText } from "@/lib/i18n"
import { colors, fonts } from "@/lib/theme"

const styles = StyleSheet.create({
  display: { fontSize: 36, lineHeight: 41, fontFamily: fonts.semibold, letterSpacing: -1.4 },
  title: { fontSize: 27, lineHeight: 33, fontFamily: fonts.semibold, letterSpacing: -0.8 },
  heading: { fontSize: 20, lineHeight: 26, fontFamily: fonts.semibold, letterSpacing: -0.45 },
  strong: { fontSize: 16, lineHeight: 22, fontFamily: fonts.semibold, letterSpacing: -0.2 },
  body: { fontSize: 16, lineHeight: 24, fontFamily: fonts.regular, letterSpacing: -0.1 },
  label: { fontSize: 14, lineHeight: 19, fontFamily: fonts.medium },
  small: { fontSize: 14, lineHeight: 20, fontFamily: fonts.regular },
  tiny: { fontSize: 11, lineHeight: 14, fontFamily: fonts.medium },
})

export type Look = keyof typeof styles
type Props = TextProps & { look?: Look; color?: string; center?: boolean }

export const Text = ({ look = "body", color = colors.ink, center, style, ...props }: Props) => {
  const { locale } = useText()
  // Ethiopic letters are taller and need no tightening.
  const roomy = locale === "am" && { letterSpacing: 0, lineHeight: Math.round(styles[look].lineHeight * 1.12) }
  return <NativeText maxFontSizeMultiplier={1.5} {...props} style={[styles[look], { color }, center && { textAlign: "center" }, roomy, style]} />
}

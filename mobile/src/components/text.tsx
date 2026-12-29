import { Text as NativeText, StyleSheet, type TextProps } from "react-native"
import { useText } from "@/lib/i18n"
import { colors, fonts } from "@/lib/theme"

const styles = StyleSheet.create({
  display: { fontSize: 32, lineHeight: 38, fontFamily: fonts.semibold, letterSpacing: -0.8 },
  title: { fontSize: 25, lineHeight: 31, fontFamily: fonts.semibold, letterSpacing: -0.5 },
  heading: { fontSize: 18, lineHeight: 24, fontFamily: fonts.semibold, letterSpacing: -0.2 },
  strong: { fontSize: 16, lineHeight: 22, fontFamily: fonts.medium },
  body: { fontSize: 16, lineHeight: 24, fontFamily: fonts.regular },
  label: { fontSize: 14, lineHeight: 19, fontFamily: fonts.medium },
  small: { fontSize: 13, lineHeight: 18, fontFamily: fonts.regular },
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

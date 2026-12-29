import { router, useIsFocused } from "expo-router"
import { StatusBar } from "expo-status-bar"
import type { ReactNode } from "react"
import { StyleSheet, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { useMe, useTone } from "@/lib/session"
import { colors } from "@/lib/theme"
import { Avatar } from "../bits"
import { Press } from "../press"
import { Text } from "../text"

/** The top of the first tab wears the base color of the role. */
export const Hero = ({ title, note, children }: { title: string; note?: string; children?: ReactNode }) => {
  const me = useMe()
  const tone = useTone()
  const { top } = useSafeAreaInsets()
  const isFocused = useIsFocused()
  return (
    <View style={[styles.hero, { paddingTop: top + 16, backgroundColor: tone.base }]}>
      {isFocused && <StatusBar style="light" />}
      <View style={styles.inside}>
        <View style={styles.row}>
          <View style={styles.text}>
            {note && (
              <Text look="label" color={colors.white} style={styles.note}>
                {note}
              </Text>
            )}
            <Text look="title" color={colors.white} accessibilityRole="header">
              {title}
            </Text>
          </View>
          <Press onPress={() => router.push("/profile")} accessibilityLabel={me.username} style={styles.avatar}>
            <Avatar person={me} size={42} />
          </Press>
        </View>
        {children}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  hero: { paddingHorizontal: 20, paddingBottom: 22, borderBottomLeftRadius: 26, borderBottomRightRadius: 26 },
  inside: { width: "100%", maxWidth: 680, alignSelf: "center", gap: 18 },
  row: { flexDirection: "row", alignItems: "center", gap: 14 },
  text: { flex: 1, gap: 2 },
  note: { opacity: 0.86 },
  avatar: { borderRadius: 23, borderWidth: 2, borderColor: "rgba(255, 255, 255, 0.5)" },
})

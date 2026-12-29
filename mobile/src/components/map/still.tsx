import { Image } from "expo-image"
import { useState } from "react"
import { type StyleProp, StyleSheet, type TextStyle, View } from "react-native"
import { tilesAround } from "@/lib/tiles"
import { colors, float, tones } from "@/lib/theme"
import type { Spot } from "@/lib/types"
import { Text } from "../text"

const ZOOM = 17
const SIZE = 190

type Props = { spot: Spot; fill?: string; pin?: number; credit?: StyleProp<TextStyle> }

/** A picture of a place. It is there at once, a map that can be moved takes seconds on a slow phone. */
export const StillMap = ({ spot, fill = tones.CITIZEN.base, pin = 26, credit }: Props) => {
  const [box, setBox] = useState({ width: 0, height: 0 })
  return (
    <View
      style={styles.map}
      pointerEvents="none"
      onLayout={({ nativeEvent: { layout } }) => setBox({ width: layout.width, height: layout.height })}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {box.width > 0 &&
        tilesAround(spot, { ...box, zoom: ZOOM, size: SIZE }).map(({ url, left, top }) => (
          <Image key={url} source={{ uri: url, headers: { "User-Agent": "Negari/2.0" } }} style={[styles.tile, { left, top }]} transition={120} />
        ))}
      <View style={[styles.pin, { width: pin, height: pin, borderRadius: pin / 2, borderWidth: pin / 6.5, marginLeft: -pin / 2, marginTop: -pin / 2, backgroundColor: fill }]} />
      <Text look="tiny" color={colors.muted} style={[styles.credit, credit]} maxFontSizeMultiplier={1}>
        © OpenStreetMap
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  map: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, overflow: "hidden", backgroundColor: "#e6eaeb" },
  tile: { position: "absolute", width: SIZE + 0.5, height: SIZE + 0.5 },
  pin: { position: "absolute", left: "50%", top: "50%", borderColor: colors.white, boxShadow: float },
  credit: { position: "absolute", right: 12, bottom: 12, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 9, overflow: "hidden", fontSize: 9, backgroundColor: "rgba(255, 255, 255, 0.8)" },
})

import { Image } from "expo-image"
import { useState } from "react"
import { FlatList, StyleSheet, View, useWindowDimensions } from "react-native"
import { useText } from "@/lib/i18n"
import { colors, pinFill } from "@/lib/theme"
import type { Report } from "@/lib/types"
import { StillMap } from "../map"
import type { Viewing } from "../photos"
import { Press } from "../press"
import { Text } from "../text"

export const SHEET = 34
export const heroHeight = (report: Pick<Report, "images">, width: number, height: number) => (report.images.length ? Math.min(width * 1.02, height * 0.5) : Math.min(width * 0.62, height * 0.34)) + SHEET

/** The photos from edge to edge. A report without one shows its place. */
export const Hero = ({ report, onOpen }: { report: Report; onOpen: (viewing: Viewing) => void }) => {
  const { t } = useText()
  const window = useWindowDimensions()
  const [index, setIndex] = useState(0)
  const { images, location, status } = report
  const { width } = window
  const height = heroHeight(report, width, window.height)
  if (!images.length) {
    return (
      <View style={[styles.hero, { height }]}>
        <StillMap spot={location} fill={pinFill(status)} pin={30} credit={{ bottom: SHEET + 12, right: 20 }} />
      </View>
    )
  }
  return (
    <View style={[styles.hero, { height }]}>
      <FlatList
        data={images}
        horizontal
        pagingEnabled
        scrollEnabled={images.length > 1}
        showsHorizontalScrollIndicator={false}
        onScroll={({ nativeEvent }) => setIndex(Math.round(nativeEvent.contentOffset.x / width))}
        scrollEventThrottle={32}
        keyExtractor={(image) => image}
        renderItem={({ item, index: position }) => (
          <Press depth={1} onPress={() => onOpen({ images, index: position })} accessibilityLabel={t("photo.view")}>
            <Image source={item} style={{ width, height }} contentFit="cover" transition={120} />
          </Press>
        )}
      />
      {images.length > 1 && (
        <View style={styles.count} pointerEvents="none">
          <Text look="label">
            {index + 1} / {images.length}
          </Text>
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  hero: { backgroundColor: colors.fill },
  count: { position: "absolute", right: 18, bottom: SHEET + 16, paddingHorizontal: 13, paddingVertical: 5, borderRadius: 15, backgroundColor: colors.white },
})

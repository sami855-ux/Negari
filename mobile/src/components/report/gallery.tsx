import { Image } from "expo-image"
import { useState } from "react"
import { FlatList, StyleSheet, View } from "react-native"
import { useText } from "@/lib/i18n"
import { colors } from "@/lib/theme"
import type { Viewing } from "../photos"
import { Press } from "../press"
import { Text } from "../text"

const HEIGHT = 236

export const Gallery = ({ images, onOpen }: { images: string[]; onOpen: (viewing: Viewing) => void }) => {
  const { t } = useText()
  const [width, setWidth] = useState(0)
  const [index, setIndex] = useState(0)
  return (
    <View style={styles.frame} onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}>
      {width > 0 && (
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
              <Image source={item} style={{ width, height: HEIGHT }} contentFit="cover" transition={180} />
            </Press>
          )}
        />
      )}
      {images.length > 1 && (
        <View style={styles.count} pointerEvents="none">
          <Text look="small" color={colors.white}>
            {index + 1} / {images.length}
          </Text>
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  frame: { height: HEIGHT, borderRadius: 20, overflow: "hidden", backgroundColor: colors.wash },
  count: { position: "absolute", right: 12, bottom: 12, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 9, backgroundColor: "rgba(20, 24, 27, 0.66)" },
})

import { Image } from "expo-image"
import { Camera, Images, type LucideIcon, Play, Video, X } from "@/components/icons"
import { useState } from "react"
import { ActivityIndicator, FlatList, Modal, ScrollView, StyleSheet, View, useWindowDimensions } from "react-native"
import { GestureHandlerRootView } from "react-native-gesture-handler"
import Animated, { LinearTransition, ZoomIn, ZoomOut } from "react-native-reanimated"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { useText } from "@/lib/i18n"
import { useTone } from "@/lib/session"
import { colors } from "@/lib/theme"
import type { Photo } from "@/lib/types"
import type { Picker } from "@/lib/use-picker"
import { IconButton } from "./button"
import { Press } from "./press"
import { Sheet, SheetItem } from "./sheet"
import { Text } from "./text"

const Remove = ({ label, onPress }: { label: string; onPress: () => void }) => (
  <Press onPress={onPress} accessibilityLabel={label} hitSlop={10} style={styles.remove}>
    <X size={15} color={colors.ink} strokeWidth={2.6} />
  </Press>
)

const Add = ({ icon: Icon, label, onPress, disabled }: { icon: LucideIcon; label: string; onPress: () => void; disabled: boolean }) => (
  <Press onPress={onPress} disabled={disabled} style={styles.add}>
    <Icon size={23} color={colors.ink} />
    <Text look="small" center numberOfLines={2} maxFontSizeMultiplier={1.2}>
      {label}
    </Text>
  </Press>
)

type PickerProps = { picker: Picker; photos: Photo[]; video?: Photo | null; onVideo?: (video: Photo | null) => void; error?: string }

export const PhotoPicker = ({ picker, photos, video, onVideo, error }: PickerProps) => {
  const { t } = useText()
  const tone = useTone()
  const [isAsking, setIsAsking] = useState(false)
  const { isBusy, coming, room } = picker
  const isEmpty = !photos.length && !coming && !video
  const film = (pick: () => void) => {
    setIsAsking(false)
    pick()
  }

  return (
    <View style={styles.picker}>
      {isEmpty ? (
        <View style={styles.row}>
          <Press onPress={picker.take} disabled={isBusy} style={[styles.first, { backgroundColor: tone.soft }]}>
            <Camera size={32} color={tone.base} strokeWidth={2} />
            <Text look="strong" color={tone.deep}>
              {t("photo.take")}
            </Text>
          </Press>
          <View style={styles.others}>
            <Add icon={Images} label={t("photo.choose")} onPress={picker.choose} disabled={isBusy} />
            {onVideo && <Add icon={Video} label={t("video.add")} onPress={() => setIsAsking(true)} disabled={isBusy} />}
          </View>
        </View>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={styles.strip} contentContainerStyle={styles.content}>
          {photos.map(({ uri }) => (
            <Animated.View key={uri} entering={ZoomIn.duration(180)} exiting={ZoomOut.duration(140)} layout={LinearTransition.duration(180)}>
              <Image source={uri} style={styles.photo} contentFit="cover" />
              <Remove label={t("photo.remove")} onPress={() => picker.remove(uri)} />
            </Animated.View>
          ))}
          {Array.from({ length: coming }, (_, index) => (
            <Animated.View key={index} entering={ZoomIn.duration(180)} accessible accessibilityLabel={t("photo.working")} style={[styles.photo, styles.middle]}>
              <ActivityIndicator color={tone.base} />
            </Animated.View>
          ))}
          {video && (
            <Animated.View key={video.uri} entering={ZoomIn.duration(180)} exiting={ZoomOut.duration(140)} layout={LinearTransition.duration(180)}>
              <View style={[styles.photo, styles.middle, styles.video]}>
                <Play size={26} color={colors.white} fill={colors.white} />
                <Text look="label" color={colors.white}>
                  {t("video.name")}
                </Text>
              </View>
              <Remove label={t("video.remove")} onPress={() => onVideo?.(null)} />
            </Animated.View>
          )}
          <Animated.View layout={LinearTransition.duration(180)} style={styles.more}>
            {room > 0 && <Add icon={Camera} label={t("photo.take")} onPress={picker.take} disabled={isBusy} />}
            {room > 0 && <Add icon={Images} label={t("photo.choose")} onPress={picker.choose} disabled={isBusy} />}
          </Animated.View>
          {onVideo && !video && (
            <Animated.View layout={LinearTransition.duration(180)} style={styles.more}>
              <Add icon={Video} label={t("video.add")} onPress={() => setIsAsking(true)} disabled={isBusy} />
            </Animated.View>
          )}
        </ScrollView>
      )}
      {error && (
        <Text look="small" color={colors.danger}>
          {error}
        </Text>
      )}
      <Sheet open={isAsking} onClose={() => setIsAsking(false)} title={t("video.add")} hint={t("video.hint")}>
        <View>
          <SheetItem icon={Video} onPress={() => film(picker.record)}>
            {t("video.record")}
          </SheetItem>
          <SheetItem icon={Images} onPress={() => film(picker.chooseVideo)}>
            {t("video.choose")}
          </SheetItem>
        </View>
      </Sheet>
    </View>
  )
}

export type Viewing = { images: string[]; index: number } | null

export const PhotoViewer = ({ viewing, onClose }: { viewing: Viewing; onClose: () => void }) => {
  const { t } = useText()
  const { width, height } = useWindowDimensions()
  const { top, bottom } = useSafeAreaInsets()
  const [index, setIndex] = useState(0)
  return (
    <Modal visible={Boolean(viewing)} transparent animationType="fade" onRequestClose={onClose} onShow={() => setIndex(viewing?.index ?? 0)} statusBarTranslucent navigationBarTranslucent>
      <GestureHandlerRootView style={styles.viewer}>
        {viewing && (
          <FlatList
            data={viewing.images}
            horizontal
            pagingEnabled
            initialScrollIndex={viewing.index}
            getItemLayout={(_, position) => ({ length: width, offset: width * position, index: position })}
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={({ nativeEvent }) => setIndex(Math.round(nativeEvent.contentOffset.x / width))}
            keyExtractor={(image) => image}
            renderItem={({ item }) => (
              <ScrollView
                style={{ width, height }}
                contentContainerStyle={{ width, height }}
                maximumZoomScale={4}
                centerContent
                showsHorizontalScrollIndicator={false}
                showsVerticalScrollIndicator={false}
              >
                <Image source={item} style={{ width, height }} contentFit="contain" accessibilityLabel={t("inbox.photo")} />
              </ScrollView>
            )}
          />
        )}
        <IconButton icon={X} label={t("close")} color={colors.white} onPress={onClose} style={[styles.close, { top: top + 10 }]} />
        {viewing && viewing.images.length > 1 && (
          <Text look="label" color={colors.white} style={[styles.count, { bottom: bottom + 24 }]}>
            {index + 1} / {viewing.images.length}
          </Text>
        )}
      </GestureHandlerRootView>
    </Modal>
  )
}

const HEIGHT = 172

const styles = StyleSheet.create({
  picker: { gap: 8 },
  row: { flexDirection: "row", gap: 8, height: HEIGHT },
  first: { flex: 1.7, alignItems: "center", justifyContent: "center", gap: 10, borderRadius: 30 },
  others: { flex: 1, gap: 8 },
  strip: { marginHorizontal: -20 },
  content: { flexDirection: "row", gap: 8, paddingHorizontal: 20 },
  photo: { width: 132, height: HEIGHT, borderRadius: 28, backgroundColor: colors.fill },
  middle: { alignItems: "center", justifyContent: "center", gap: 6 },
  video: { backgroundColor: colors.ink },
  remove: { position: "absolute", top: 9, right: 9, width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center", backgroundColor: colors.white },
  more: { width: 112, gap: 8 },
  add: { flex: 1, alignItems: "center", justifyContent: "center", gap: 6, paddingHorizontal: 8, borderRadius: 26, backgroundColor: colors.fill },
  viewer: { flex: 1, backgroundColor: "rgba(10, 12, 14, 0.97)" },
  close: { position: "absolute", right: 16, backgroundColor: "rgba(255, 255, 255, 0.16)" },
  count: { position: "absolute", alignSelf: "center" },
})

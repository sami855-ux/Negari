import { Image } from "expo-image"
import { Camera, Images, Play, Video, X } from "lucide-react-native"
import { useState } from "react"
import { ActivityIndicator, FlatList, Modal, ScrollView, StyleSheet, View, useWindowDimensions } from "react-native"
import { GestureHandlerRootView } from "react-native-gesture-handler"
import Animated, { LinearTransition, ZoomIn, ZoomOut } from "react-native-reanimated"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { useText } from "@/lib/i18n"
import { MOST_PHOTOS, choosePhotos, chooseVideo, recordVideo, takePhoto } from "@/lib/photos"
import { useTone } from "@/lib/session"
import { colors } from "@/lib/theme"
import type { Photo } from "@/lib/types"
import { IconButton } from "./button"
import { Press } from "./press"
import { Sheet, SheetItem } from "./sheet"
import { Text } from "./text"
import { toast } from "./toast"

const Remove = ({ label, onPress }: { label: string; onPress: () => void }) => (
  <Press onPress={onPress} accessibilityLabel={label} hitSlop={10} style={styles.remove}>
    <X size={14} color={colors.white} strokeWidth={2.6} />
  </Press>
)

type PickerProps = {
  label: string
  hint?: string
  error?: string
  photos: Photo[]
  onChange: (update: (photos: Photo[]) => Photo[]) => void
  /** Chosen photos are still being made ready. */
  onWork: (isWorking: boolean) => void
  video?: Photo | null
  onVideo?: (video: Photo | null) => void
}

export const PhotoPicker = ({ label, hint, error, photos, onChange, onWork, video, onVideo }: PickerProps) => {
  const { t } = useText()
  const tone = useTone()
  const [isBusy, setIsBusy] = useState(false)
  const [isAsking, setIsAsking] = useState(false)
  const [coming, setComing] = useState(0)
  const room = MOST_PHOTOS - photos.length - coming

  const expect = (count: number) => {
    setComing(count)
    onWork(count > 0)
  }
  const run = async (pick: () => Promise<void>) => {
    if (isBusy) return
    setIsBusy(true)
    try {
      await pick()
    } catch (problem) {
      toast.error((problem as Error).message)
    } finally {
      expect(0)
      setIsBusy(false)
    }
  }
  const add = (pick: () => Promise<Photo[]>) =>
    run(async () => {
      const picked = await pick()
      onChange((now) => [...now, ...picked].slice(0, MOST_PHOTOS))
    })
  const addVideo = (pick: () => Promise<Photo | null>) => {
    setIsAsking(false)
    run(async () => {
      const picked = await pick()
      if (picked) onVideo?.(picked)
    })
  }

  return (
    <View style={styles.picker}>
      <Text look="label">{label}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={styles.strip} contentContainerStyle={styles.content}>
        {photos.map(({ uri }) => (
          <Animated.View key={uri} entering={ZoomIn.duration(180)} exiting={ZoomOut.duration(140)} layout={LinearTransition.duration(180)}>
            <Image source={uri} style={styles.photo} contentFit="cover" />
            <Remove label={t("photo.remove")} onPress={() => onChange((now) => now.filter((photo) => photo.uri !== uri))} />
          </Animated.View>
        ))}
        {Array.from({ length: coming }, (_, index) => (
          <Animated.View key={index} entering={ZoomIn.duration(180)} accessible accessibilityLabel={t("photo.working")} style={[styles.photo, styles.coming]}>
            <ActivityIndicator color={tone.base} />
          </Animated.View>
        ))}
        {video && (
          <Animated.View key={video.uri} entering={ZoomIn.duration(180)} exiting={ZoomOut.duration(140)} layout={LinearTransition.duration(180)}>
            <View style={[styles.photo, styles.video]}>
              <Play size={22} color={colors.white} fill={colors.white} />
              <Text look="small" color={colors.white}>
                {t("video.name")}
              </Text>
            </View>
            <Remove label={t("video.remove")} onPress={() => onVideo?.(null)} />
          </Animated.View>
        )}
        <Animated.View layout={LinearTransition.duration(180)} style={styles.row}>
          {room > 0 && (
            <>
              <Press onPress={() => add(() => takePhoto(expect))} disabled={isBusy} style={[styles.add, { borderColor: tone.base, backgroundColor: tone.soft }]}>
                <Camera size={24} color={tone.base} />
                <Text look="small" color={tone.deep} center>
                  {t("photo.take")}
                </Text>
              </Press>
              <Press onPress={() => add(() => choosePhotos(room, expect))} disabled={isBusy} style={styles.add}>
                <Images size={24} color={colors.muted} />
                <Text look="small" color={colors.muted} center>
                  {t("photo.choose")}
                </Text>
              </Press>
            </>
          )}
          {onVideo && !video && (
            <Press onPress={() => setIsAsking(true)} disabled={isBusy} style={styles.add}>
              <Video size={24} color={colors.muted} />
              <Text look="small" color={colors.muted} center>
                {t("video.add")}
              </Text>
            </Press>
          )}
        </Animated.View>
      </ScrollView>
      {(error ?? hint) && (
        <Text look="small" color={error ? colors.danger : colors.muted}>
          {error ?? hint}
        </Text>
      )}
      <Sheet open={isAsking} onClose={() => setIsAsking(false)} title={t("video.add")} hint={t("video.hint")}>
        <View>
          <SheetItem icon={Video} onPress={() => addVideo(recordVideo)}>
            {t("video.record")}
          </SheetItem>
          <SheetItem icon={Images} onPress={() => addVideo(chooseVideo)}>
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

const styles = StyleSheet.create({
  picker: { gap: 8 },
  strip: { marginHorizontal: -20 },
  row: { flexDirection: "row", gap: 10, alignItems: "flex-end" },
  content: { flexDirection: "row", gap: 10, paddingTop: 7, paddingHorizontal: 20 },
  photo: { width: 96, height: 96, borderRadius: 16, backgroundColor: colors.wash },
  coming: { alignItems: "center", justifyContent: "center" },
  video: { alignItems: "center", justifyContent: "center", gap: 6, backgroundColor: colors.ink },
  remove: { position: "absolute", top: -6, right: -6, width: 25, height: 25, borderRadius: 13, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: colors.white, backgroundColor: colors.ink },
  add: { width: 104, height: 96, borderRadius: 16, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.white, alignItems: "center", justifyContent: "center", gap: 7, paddingHorizontal: 6 },
  viewer: { flex: 1, backgroundColor: "rgba(10, 13, 15, 0.96)" },
  close: { position: "absolute", right: 14, backgroundColor: "rgba(255, 255, 255, 0.14)" },
  count: { position: "absolute", alignSelf: "center" },
})

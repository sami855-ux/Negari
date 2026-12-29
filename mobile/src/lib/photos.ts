import { ImageManipulator, SaveFormat } from "expo-image-manipulator"
import * as ImagePicker from "expo-image-picker"
import { toast } from "@/components/toast"
import { t } from "./i18n"
import type { Photo } from "./types"

export const MOST_PHOTOS = 5
const LONGEST_SIDE = 1600
const LONGEST_VIDEO = 15
const LARGEST_VIDEO = 40 * 1024 * 1024
const newName = () => `${Date.now()}-${Math.round(Math.random() * 1e6)}`

/** Tells how many photos were chosen, before the work on them starts. */
type OnPicked = (count: number) => void

/** Phone photos are often 5 MB or more. This size is clear enough to judge the problem and cheap to send. */
const shrink = async (uri: string): Promise<Photo> => {
  const picture = await ImageManipulator.manipulate(uri, { maxWidth: LONGEST_SIDE, maxHeight: LONGEST_SIDE }).renderAsync()
  const saved = await picture.saveAsync({ compress: 0.75, format: SaveFormat.JPEG })
  return { uri: saved.uri, name: `${newName()}.jpg`, type: "image/jpeg" }
}

/** One after the other, because several open photos are too much for a small phone. */
const read = async (result: ImagePicker.ImagePickerResult | null, onPicked?: OnPicked) => {
  const assets = result?.assets ?? []
  onPicked?.(assets.length)
  const photos: Photo[] = []
  for (const { uri } of assets) {
    const photo = await shrink(uri).catch(() => null)
    if (photo) photos.push(photo)
    else toast.error(t("photo.failed"))
  }
  return photos
}

const readVideo = (result: ImagePicker.ImagePickerResult | null): Photo | null => {
  const [video] = result?.assets ?? []
  if (!video) return null
  if ((video.fileSize ?? 0) > LARGEST_VIDEO) throw new Error(t("video.tooLarge"))
  return { uri: video.uri, name: `${newName()}.mp4`, type: "video/mp4" }
}

const askForCamera = async () => {
  const { granted } = await ImagePicker.requestCameraPermissionsAsync()
  if (!granted) throw new Error(t("photo.denied"))
}

export const takePhoto = async (onPicked?: OnPicked) => {
  await askForCamera()
  return read(await ImagePicker.launchCameraAsync({ mediaTypes: ["images"] }), onPicked)
}

export const choosePhotos = async (limit: number, onPicked?: OnPicked) =>
  read(
    await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: limit > 1,
      selectionLimit: limit,
      orderedSelection: true,
    }),
    onPicked
  )

export const recordVideo = async () => {
  await askForCamera()
  return readVideo(
    await ImagePicker.launchCameraAsync({
      mediaTypes: ["videos"],
      videoMaxDuration: LONGEST_VIDEO,
      videoQuality: ImagePicker.UIImagePickerControllerQualityType.Medium,
    })
  )
}

export const chooseVideo = async () => readVideo(await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["videos"] }))

/** Android may close the app while the camera is open. What it took is still there when the app comes back. */
export const lostFiles = async (): Promise<{ photos: Photo[]; video?: Photo | null }> => {
  const result = await ImagePicker.getPendingResultAsync().catch(() => null)
  if (!result || !("assets" in result)) return { photos: [] }
  try {
    return result.assets?.[0]?.type === "video" ? { photos: [], video: readVideo(result) } : { photos: await read(result) }
  } catch {
    return { photos: [] }
  }
}

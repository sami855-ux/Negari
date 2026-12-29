import { ImageManipulator, SaveFormat } from "expo-image-manipulator"
import * as ImagePicker from "expo-image-picker"
import { t } from "./i18n"
import type { Photo } from "./types"

const LONGEST_SIDE = 1600
const LONGEST_VIDEO = 15
const LARGEST_VIDEO = 40 * 1024 * 1024
const newName = () => `${Date.now()}-${Math.round(Math.random() * 1e6)}`

/** Phone photos are often 5 MB or more. This size is clear enough to judge the problem and cheap to send. */
const shrink = async ({ uri, width, height }: ImagePicker.ImagePickerAsset): Promise<Photo> => {
  const picture = ImageManipulator.manipulate(uri)
  if (Math.max(width, height) > LONGEST_SIDE) picture.resize(width > height ? { width: LONGEST_SIDE } : { height: LONGEST_SIDE })
  const saved = await (await picture.renderAsync()).saveAsync({ compress: 0.75, format: SaveFormat.JPEG })
  return { uri: saved.uri, name: `${newName()}.jpg`, type: "image/jpeg" }
}

const read = async (result: ImagePicker.ImagePickerResult | null) => {
  if (!result || result.canceled) return []
  try {
    return await Promise.all(result.assets.map(shrink))
  } catch {
    throw new Error(t("photo.failed"))
  }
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

export const takePhoto = async () => {
  await askForCamera()
  return read(await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.9 }))
}

export const choosePhotos = async (limit: number) =>
  read(
    await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: limit > 1,
      selectionLimit: limit,
      orderedSelection: true,
      quality: 0.9,
    })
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

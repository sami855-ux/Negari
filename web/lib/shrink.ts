const LONGEST_SIDE = 1600
const SMALL = 700_000

/** Phone photos are often 5 MB or more. This size is clear enough to judge the problem and cheap to send. */
export const shrink = async (file: File) => {
  if (file.size < SMALL) return file
  try {
    const picture = await createImageBitmap(file)
    const scale = Math.min(1, LONGEST_SIDE / Math.max(picture.width, picture.height))
    const canvas = new OffscreenCanvas(Math.round(picture.width * scale), Math.round(picture.height * scale))
    canvas.getContext("2d")!.drawImage(picture, 0, 0, canvas.width, canvas.height)
    const smaller = await canvas.convertToBlob({ type: "image/jpeg", quality: 0.8 })
    return smaller.size < file.size ? new File([smaller], file.name.replace(/\.\w+$/, ".jpg"), { type: "image/jpeg" }) : file
  } catch {
    return file
  }
}

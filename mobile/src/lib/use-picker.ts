import { useState } from "react"
import { toast } from "@/components/toast"
import { MOST_PHOTOS, choosePhotos, chooseVideo, recordVideo, takePhoto } from "./photos"
import type { Photo } from "./types"

type Options = {
  photos: Photo[]
  onChange: (update: (photos: Photo[]) => Photo[]) => void
  onVideo?: (video: Photo | null) => void
}

/** Takes and chooses photos, and knows how many of them are still being made ready. */
export const usePicker = ({ photos, onChange, onVideo }: Options) => {
  const [isBusy, setIsBusy] = useState(false)
  const [coming, setComing] = useState(0)
  const room = MOST_PHOTOS - photos.length - coming

  const run = async (pick: () => Promise<void>) => {
    if (isBusy) return
    setIsBusy(true)
    try {
      await pick()
    } catch (problem) {
      toast.error((problem as Error).message)
    } finally {
      setComing(0)
      setIsBusy(false)
    }
  }
  const add = (pick: () => Promise<Photo[]>) =>
    run(async () => {
      if (room <= 0) return
      const picked = await pick()
      onChange((now) => [...now, ...picked].slice(0, MOST_PHOTOS))
    })
  const addVideo = (pick: () => Promise<Photo | null>) =>
    run(async () => {
      const picked = await pick()
      if (picked) onVideo?.(picked)
    })

  return {
    isBusy,
    coming,
    room,
    take: () => add(() => takePhoto(setComing)),
    choose: () => add(() => choosePhotos(room, setComing)),
    record: () => addVideo(recordVideo),
    chooseVideo: () => addVideo(chooseVideo),
    remove: (uri: string) => onChange((now) => now.filter((photo) => photo.uri !== uri)),
  }
}

export type Picker = ReturnType<typeof usePicker>

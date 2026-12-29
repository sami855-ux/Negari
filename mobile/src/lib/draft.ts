import AsyncStorage from "@react-native-async-storage/async-storage"
import { useCallback, useEffect, useRef, useState } from "react"
import { fileExists } from "./files"
import type { Photo, Spot } from "./types"

export type Draft = {
  title: string
  description: string
  photos: Photo[]
  video: Photo | null
  spot: Spot | null
  address: string
  city: string
  area: string
  categoryId: string
  isUrgent: boolean
  isAnonymous: boolean
}

const EMPTY: Draft = {
  title: "",
  description: "",
  photos: [],
  video: null,
  spot: null,
  address: "",
  city: "",
  area: "",
  categoryId: "",
  isUrgent: false,
  isAnonymous: false,
}

/** A half written report survives a phone call, a closed app and an empty battery. */
export const useDraft = (userId: string) => {
  const store = `negari.draft.${userId}`
  const [draft, setDraft] = useState<Draft | null>(null)
  const isCleared = useRef(false)

  useEffect(() => {
    AsyncStorage.getItem(store)
      .then((stored) => {
        const saved: Partial<Draft> = stored ? JSON.parse(stored) : {}
        setDraft({
          ...EMPTY,
          ...saved,
          photos: (saved.photos ?? []).filter(({ uri }) => fileExists(uri)),
          video: saved.video && fileExists(saved.video.uri) ? saved.video : null,
        })
      })
      .catch(() => setDraft(EMPTY))
  }, [store])

  useEffect(() => {
    if (!draft || isCleared.current) return
    const timer = setTimeout(() => AsyncStorage.setItem(store, JSON.stringify(draft)), 250)
    return () => clearTimeout(timer)
  }, [draft, store])

  const set = useCallback((values: Partial<Draft>) => setDraft((now) => ({ ...(now ?? EMPTY), ...values })), [])
  const setPhotos = useCallback((update: (photos: Photo[]) => Photo[]) => setDraft((now) => ({ ...(now ?? EMPTY), photos: update(now?.photos ?? []) })), [])
  const clear = useCallback(async () => {
    isCleared.current = true
    await AsyncStorage.removeItem(store)
  }, [store])

  const isEmpty = !draft || (!draft.title.trim() && !draft.description.trim() && !draft.photos.length && !draft.video)
  return { draft, set, setPhotos, clear, isEmpty }
}

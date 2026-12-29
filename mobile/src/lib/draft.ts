import AsyncStorage from "@react-native-async-storage/async-storage"
import { useCallback, useEffect, useRef, useState } from "react"
import { fileExists } from "./files"
import type { Photo, Spot } from "./types"

export type Draft = {
  text: string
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
  text: "",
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

type Stored = Partial<Draft & { title: string; description: string }>
const storeOf = (userId: string) => `negari.draft.${userId}`
// Drafts from before the form had one text box keep their words.
const textOf = ({ text, title, description }: Stored) => text ?? [title, description].filter(Boolean).join(". ")

/** The first words of what waits to be sent, for the home page. */
export const peekDraft = async (userId: string) => {
  const stored = await AsyncStorage.getItem(storeOf(userId)).catch(() => null)
  return stored ? textOf(JSON.parse(stored)).trim() : ""
}

/** The server wants a title. The first sentence is one. */
export const titleOf = (text: string) => {
  const whole = text.trim().replace(/\s+/g, " ")
  const first = text.trim().split(/(?<=[.!?።])\s|\n/)[0].replace(/[.።]$/, "").trim()
  const line = first.length < 4 ? whole : first
  if (line.length <= 90) return line
  return `${line.slice(0, 90).replace(/\s+\S*$/, "")}…`
}

/** What a description says beyond the title above it. */
export const beyondTitle = ({ title, description }: { title: string; description: string }) => {
  if (!description.startsWith(title)) return description
  return description.slice(title.length).replace(/^[\s.!?።]+/, "")
}

/** A half written report survives a phone call, a closed app and an empty battery. */
export const useDraft = (userId: string) => {
  const store = storeOf(userId)
  const [draft, setDraft] = useState<Draft | null>(null)
  const isCleared = useRef(false)

  useEffect(() => {
    AsyncStorage.getItem(store)
      .then((stored) => {
        const saved: Stored = stored ? JSON.parse(stored) : {}
        const { title, description, ...rest } = saved
        setDraft({
          ...EMPTY,
          ...rest,
          text: textOf({ text: rest.text, title, description }),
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

  const isEmpty = !draft || (!draft.text.trim() && !draft.photos.length && !draft.video)
  return { draft, set, setPhotos, clear, isEmpty }
}

import AsyncStorage from "@react-native-async-storage/async-storage"
import { randomUUID } from "expo-crypto"
import { useSyncExternalStore } from "react"
import { ApiError, request } from "./api"
import { appendKept, dropFiles, keepFiles } from "./files"
import type { Action, Photo } from "./types"

export type Parcel = {
  id: string
  path: string
  step: "report" | Action
  title: string
  reportId?: string
  values: Record<string, string>
  files: string[]
  video?: string
  createdAt: string
  problem?: { code: string; message: string }
}
type NewParcel = Pick<Parcel, "path" | "step" | "title" | "reportId"> & { values: Record<string, unknown>; photos: Photo[]; video?: Photo | null }
type Listener = { onSent: (parcel: Parcel) => void; onRefused: (parcel: Parcel, error: ApiError) => void }

let owner: string | null = null
let parcels: Parcel[] = []
let sending: string[] = []
let isFlushing = false
let events: Listener | null = null
const watchers = new Set<() => void>()

const store = (userId: string) => `negari.outbox.${userId}`

const change = (next: Parcel[]) => {
  parcels = next
  watchers.forEach((watcher) => watcher())
  if (owner) AsyncStorage.setItem(store(owner), JSON.stringify(parcels)).catch(() => {})
}
const update = (id: string, values: Partial<Parcel>) => change(parcels.map((parcel) => (parcel.id === id ? { ...parcel, ...values } : parcel)))
const setSending = (next: string[]) => {
  sending = next
  watchers.forEach((watcher) => watcher())
}
const drop = (id: string) => {
  dropFiles(id)
  change(parcels.filter((parcel) => parcel.id !== id))
}

/** These problems pass by themselves. Anything else needs a person to look at it. */
export const isTemporary = (error: unknown) =>
  error instanceof ApiError && (error.status === 0 || error.status === 401 || error.status === 429 || error.status >= 500 || error.code === "STILL_SENDING")

const deliver = async <T>(parcel: Parcel) => {
  setSending([...sending, parcel.id])
  try {
    let body: unknown = parcel.values
    if (parcel.files.length || parcel.step === "report") {
      const form = new FormData()
      for (const [name, value] of Object.entries(parcel.values)) form.append(name, value)
      await appendKept(form, "images", parcel.id, parcel.files)
      if (parcel.video) await appendKept(form, "video", parcel.id, [parcel.video])
      body = form
    }
    const { data } = await request<T>(parcel.path, { method: "POST", body, key: parcel.id })
    drop(parcel.id)
    return data
  } finally {
    setSending(sending.filter((id) => id !== parcel.id))
  }
}

/** Tries to send right away. Without a connection it keeps everything on the phone and answers null. */
export const post = async <T>({ values, photos, video, ...rest }: NewParcel): Promise<T | null> => {
  const id = randomUUID()
  await keepFiles(id, video ? [...photos, video] : photos)
  const filled = Object.entries(values).filter(([, value]) => value !== undefined && value !== null && value !== "")
  const parcel: Parcel = {
    ...rest,
    id,
    values: Object.fromEntries(filled.map(([name, value]) => [name, String(value)])),
    files: photos.map(({ name }) => name),
    ...(video && { video: video.name }),
    createdAt: new Date().toISOString(),
  }
  change([...parcels, parcel])
  try {
    return await deliver<T>(parcel)
  } catch (error) {
    if (isTemporary(error)) return null
    drop(id)
    throw error
  }
}

export const flush = async () => {
  if (isFlushing || !owner) return
  isFlushing = true
  try {
    for (const { id } of parcels.filter(({ problem }) => !problem)) {
      const parcel = parcels.find((item) => item.id === id)
      if (!parcel || sending.includes(id)) continue
      try {
        await deliver(parcel)
        events?.onSent(parcel)
      } catch (error) {
        if (isTemporary(error)) return
        const { code, message } = error as ApiError
        update(id, { problem: { code: code ?? "FAILED", message } })
        events?.onRefused(parcel, error as ApiError)
      }
    }
  } finally {
    isFlushing = false
  }
}

export const retry = async (id: string) => {
  update(id, { problem: undefined })
  await flush()
}
export const discard = drop

export const openOutbox = async (userId: string, listener: Listener) => {
  owner = userId
  events = listener
  const stored = await AsyncStorage.getItem(store(userId)).catch(() => null)
  if (owner !== userId) return
  parcels = stored ? JSON.parse(stored) : []
  watchers.forEach((watcher) => watcher())
  await flush()
}

export const closeOutbox = () => {
  owner = null
  events = null
  parcels = []
  watchers.forEach((watcher) => watcher())
}

const watch = (watcher: () => void) => {
  watchers.add(watcher)
  return () => watchers.delete(watcher)
}
export const useOutbox = () => {
  const items = useSyncExternalStore(watch, () => parcels, () => parcels)
  const active = useSyncExternalStore(watch, () => sending, () => sending)
  return { items, sending: active }
}

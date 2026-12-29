import type { Photo } from "./types"

// The browser version is for development. It keeps photos only while the page is open.
const kept = new Map<string, Photo[]>()

const read = async (uri: string) => (await fetch(uri)).blob()

export const keepFiles = async (id: string, files: Photo[]) => {
  kept.set(id, files)
}

export const dropFiles = (id: string) => {
  kept.delete(id)
}

export const appendKept = async (form: FormData, field: string, id: string, names: string[]) => {
  for (const { uri, name } of kept.get(id) ?? []) if (names.includes(name)) form.append(field, await read(uri), name)
}

export const appendFile = async (form: FormData, field: string, { uri, name }: Photo) => {
  form.append(field, await read(uri), name)
}

export const fileExists = (_uri: string) => true

import { Directory, File, Paths } from "expo-file-system"
import type { Photo } from "./types"

const folder = (id: string) => new Directory(Paths.document, "outbox", id)

/** Photos from the camera sit in a cache the phone may empty, so whatever waits to be sent gets its own copy. */
export const keepFiles = async (id: string, files: Photo[]) => {
  if (!files.length) return
  const target = folder(id)
  target.create({ intermediates: true, idempotent: true })
  await Promise.all(files.map(({ uri, name }) => new File(uri).copy(new File(target, name))))
}

export const dropFiles = (id: string) => {
  const target = folder(id)
  if (target.exists) target.delete()
}

export const appendKept = async (form: FormData, field: string, id: string, names: string[]) => {
  for (const name of names) form.append(field, new File(folder(id), name) as unknown as Blob, name)
}

export const appendFile = async (form: FormData, field: string, { uri, name }: Photo) => {
  form.append(field, new File(uri) as unknown as Blob, name)
}

export const fileExists = (uri: string) => new File(uri).exists

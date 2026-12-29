"use client"

import { ChevronLeft, ChevronRight, ImagePlus, Video, X } from "lucide-react"
import { Dialog } from "radix-ui"
import { useEffect, useMemo } from "react"
import { toast } from "sonner"
import { shrink } from "@/lib/shrink"

const NONE: File[] = []

export type Viewing = { images: string[]; index: number } | null

export const PhotoViewer = ({ viewing, onChange }: { viewing: Viewing; onChange: (viewing: Viewing) => void }) => {
  const move = (step: number) =>
    viewing && onChange({ ...viewing, index: (viewing.index + step + viewing.images.length) % viewing.images.length })
  const arrow = "absolute top-1/2 grid size-12 -translate-y-1/2 place-items-center rounded-full bg-black/50 text-white hover:bg-black/75"
  return (
    <Dialog.Root open={Boolean(viewing)} onOpenChange={(open) => !open && onChange(null)}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[1100] animate-fade bg-black/85" />
        <Dialog.Content
          aria-describedby={undefined}
          onKeyDown={({ key }) => (key === "ArrowLeft" ? move(-1) : key === "ArrowRight" && move(1))}
          className="fixed inset-0 z-[1101] grid place-items-center p-4 outline-none sm:p-12"
        >
          <Dialog.Title className="sr-only">Photo</Dialog.Title>
          {viewing && <img key={viewing.index} src={viewing.images[viewing.index]} alt="" className="max-h-full max-w-full animate-fade rounded-lg object-contain" />}
          {viewing && viewing.images.length > 1 && (
            <>
              <button type="button" onClick={() => move(-1)} className={`${arrow} left-3`} aria-label="Previous photo">
                <ChevronLeft />
              </button>
              <button type="button" onClick={() => move(1)} className={`${arrow} right-3`} aria-label="Next photo">
                <ChevronRight />
              </button>
            </>
          )}
          <Dialog.Close className="absolute right-3 top-3 grid size-11 place-items-center rounded-full bg-black/50 text-white hover:bg-black/75" aria-label="Close">
            <X className="size-5" />
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

const MB = 1024 * 1024
const PHOTO_MB = 10
const VIDEO_MB = 40

const usePreviews = (files: File[]) => {
  const previews = useMemo(() => files.map((file) => URL.createObjectURL(file)), [files])
  useEffect(() => () => previews.forEach((url) => URL.revokeObjectURL(url)), [previews])
  return previews
}

const Remove = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <button
    type="button"
    onClick={onClick}
    aria-label={label}
    className="absolute -right-1.5 -top-1.5 grid size-6 place-items-center rounded-full bg-ink text-white shadow"
  >
    <X className="size-3.5" />
  </button>
)

type AddProps = { icon: typeof Video; label: string; accept: string; multiple?: boolean; onAdd: (files: File[]) => void }

const Add = ({ icon: Icon, label, accept, multiple, onAdd }: AddProps) => (
  <label
    title={label}
    className="grid size-20 cursor-pointer place-items-center rounded-lg border border-dashed border-[#b9c2c7] text-muted transition-colors focus-within:border-role hover:border-role hover:bg-role-soft hover:text-role"
  >
    <Icon className="size-6" aria-hidden />
    <span className="sr-only">{label}</span>
    <input
      type="file"
      accept={accept}
      multiple={multiple}
      className="sr-only"
      onChange={({ target }) => {
        onAdd([...(target.files ?? [])])
        target.value = ""
      }}
    />
  </label>
)

type PickerProps = {
  files: File[]
  onChange: (files: File[]) => void
  max?: number
  label: string
  hint?: string
  video?: File[]
  onVideo?: (video: File[]) => void
}

export const PhotoPicker = ({ files, onChange, max = 5, label, hint, video = NONE, onVideo }: PickerProps) => {
  const previews = usePreviews(files)
  const [clip] = usePreviews(video)

  const addPhotos = async (chosen: File[]) => {
    const smaller = await Promise.all(chosen.filter(({ type }) => type.startsWith("image/")).map(shrink))
    const good = smaller.filter(({ size }) => size <= PHOTO_MB * MB)
    if (good.length < chosen.length) toast.error(`Choose photos of up to ${PHOTO_MB} MB`)
    onChange([...files, ...good].slice(0, max))
  }
  const addVideo = ([file]: File[]) => {
    if (!file) return
    if (!file.type.startsWith("video/") || file.size > VIDEO_MB * MB) return toast.error(`Choose a video of up to ${VIDEO_MB} MB`)
    onVideo?.([file])
  }

  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium">{label}</legend>
      <div className="flex flex-wrap gap-2.5">
        {previews.map((url, index) => (
          <span key={url} className="relative animate-pop">
            <img src={url} alt="" className="size-20 rounded-lg object-cover" />
            <Remove label="Remove photo" onClick={() => onChange(files.filter((_, other) => other !== index))} />
          </span>
        ))}
        {clip && (
          <span className="relative animate-pop">
            <video src={clip} muted playsInline preload="metadata" className="size-20 rounded-lg bg-ink object-cover" />
            <span className="pointer-events-none absolute inset-0 grid place-items-center text-white">
              <Video className="size-6 drop-shadow" aria-hidden />
            </span>
            <Remove label="Remove video" onClick={() => onVideo?.([])} />
          </span>
        )}
        {files.length < max && <Add icon={ImagePlus} label="Add photos" accept="image/*" multiple onAdd={addPhotos} />}
        {onVideo && !clip && <Add icon={Video} label="Add a video" accept="video/mp4,video/webm,video/quicktime" onAdd={addVideo} />}
      </div>
      {hint && <p className="mt-1.5 text-[13px] text-muted">{hint}</p>}
    </fieldset>
  )
}

"use client"

import clsx from "clsx"
import { ChevronLeft, ChevronRight, ImagePlus, Video, X } from "lucide-react"
import { Dialog } from "radix-ui"
import { useEffect, useMemo, useState } from "react"
import { toast } from "sonner"
import { shrink } from "@/lib/shrink"

const NONE: File[] = []

export type Viewing = { images: string[]; index: number } | null

export const PhotoViewer = ({ viewing, onChange }: { viewing: Viewing; onChange: (viewing: Viewing) => void }) => {
  const move = (step: number) =>
    viewing && onChange({ ...viewing, index: (viewing.index + step + viewing.images.length) % viewing.images.length })
  const round = "grid size-12 place-items-center rounded-full bg-white/14 text-white transition-colors hover:bg-white/28 focus-visible:outline-white"
  return (
    <Dialog.Root open={Boolean(viewing)} onOpenChange={(open) => !open && onChange(null)}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[1100] animate-fade bg-[#0b0d0e]/94" />
        <Dialog.Content
          aria-describedby={undefined}
          onKeyDown={({ key }) => (key === "ArrowLeft" ? move(-1) : key === "ArrowRight" && move(1))}
          className="fixed inset-0 z-[1101] grid place-items-center p-3 outline-none sm:p-12"
        >
          <Dialog.Title className="sr-only">Photo</Dialog.Title>
          {viewing && <img key={viewing.index} src={viewing.images[viewing.index]} alt="" className="max-h-full max-w-full animate-fade rounded-3xl object-contain" />}
          {viewing && viewing.images.length > 1 && (
            <div className="absolute bottom-6 flex items-center gap-4 text-white">
              <button type="button" onClick={() => move(-1)} className={round} aria-label="Previous photo">
                <ChevronLeft />
              </button>
              <span className="tabular-nums">
                {viewing.index + 1} of {viewing.images.length}
              </span>
              <button type="button" onClick={() => move(1)} className={round} aria-label="Next photo">
                <ChevronRight />
              </button>
            </div>
          )}
          <Dialog.Close className={clsx(round, "absolute right-4 top-4")} aria-label="Close">
            <X className="size-5" />
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/** The first photo is large, the others wait beside it. */
export const Gallery = ({ images, onOpen, className }: { images: string[]; onOpen: (index: number) => void; className?: string }) => {
  const side = images.slice(1, 3)
  const more = images.length - 3
  const photo = "group relative size-full overflow-hidden rounded-3xl"
  const picture = "size-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
  return (
    <div className={clsx("grid gap-2", side.length && "grid-cols-[2fr_1fr]", className)}>
      <button type="button" onClick={() => onOpen(0)} aria-label="Open photo" className={photo}>
        <img src={images[0]} alt="" className={picture} />
      </button>
      {side.length > 0 && (
        <div className="grid min-h-0 auto-rows-fr gap-2">
          {side.map((image, index) => (
            <button key={image} type="button" onClick={() => onOpen(index + 1)} aria-label="Open photo" className={clsx(photo, "min-h-0")}>
              <img src={image} alt="" className={picture} />
              {index === 1 && more > 0 && <span className="absolute inset-0 grid place-items-center bg-ink/55 text-2xl font-semibold text-white">+{more}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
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
  <button type="button" onClick={onClick} aria-label={label} className="absolute right-1.5 top-1.5 grid size-7 place-items-center rounded-full bg-ink/75 text-white hover:bg-ink">
    <X className="size-4" />
  </button>
)

type AddProps = { icon: typeof Video; label: string; accept: string; multiple?: boolean; onAdd: (files: File[]) => void }

const Add = ({ icon: Icon, label, accept, multiple, onAdd }: AddProps) => (
  <label className="flex size-28 cursor-pointer flex-col items-center justify-center gap-2 rounded-3xl bg-field text-sm font-medium transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-role hover:bg-role-soft hover:text-role-deep">
    <Icon className="size-6 text-role" aria-hidden />
    {label}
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
  /** Keeps what the camera wrote into the photo: when and where it was taken. */
  isExact?: boolean
}

export const PhotoPicker = ({ files, onChange, max = 5, label, hint, video = NONE, onVideo, isExact }: PickerProps) => {
  const previews = usePreviews(files)
  const [clip] = usePreviews(video)
  const [isOver, setIsOver] = useState(false)

  const addPhotos = async (chosen: File[]) => {
    const pictures = chosen.filter(({ type }) => type.startsWith("image/"))
    const smaller = await Promise.all(pictures.map((file) => (isExact && file.size <= PHOTO_MB * MB ? file : shrink(file))))
    const good = smaller.filter(({ size }) => size <= PHOTO_MB * MB)
    if (good.length < chosen.length) toast.error(`Choose photos of up to ${PHOTO_MB} MB`)
    onChange([...files, ...good].slice(0, max))
  }
  const addVideo = ([file]: File[]) => {
    if (!file) return
    if (!file.type.startsWith("video/") || file.size > VIDEO_MB * MB) return toast.error(`Choose a video of up to ${VIDEO_MB} MB`)
    onVideo?.([file])
  }
  const drop = (dropped: File[]) => {
    const clips = onVideo ? dropped.filter(({ type }) => type.startsWith("video/")) : []
    if (clips.length) addVideo(clips)
    if (dropped.length > clips.length) addPhotos(dropped.filter((file) => !clips.includes(file)))
  }

  return (
    <fieldset
      onDragOver={(event) => {
        event.preventDefault()
        setIsOver(true)
      }}
      onDragLeave={() => setIsOver(false)}
      onDrop={(event) => {
        event.preventDefault()
        setIsOver(false)
        drop([...event.dataTransfer.files])
      }}
      className={clsx("rounded-3xl transition-[background-color,box-shadow]", isOver && "bg-role-soft shadow-[0_0_0_10px_var(--role-soft)]")}
    >
      <legend className="mb-2 text-[15px] font-medium">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {previews.map((url, index) => (
          <span key={url} className="relative animate-pop">
            <img src={url} alt="" className="size-28 rounded-3xl object-cover" />
            <Remove label="Remove photo" onClick={() => onChange(files.filter((_, other) => other !== index))} />
          </span>
        ))}
        {clip && (
          <span className="relative animate-pop">
            <video src={clip} muted playsInline preload="metadata" className="size-28 rounded-3xl bg-ink object-cover" />
            <span className="pointer-events-none absolute inset-0 grid place-items-center text-white">
              <Video className="size-7 drop-shadow" aria-hidden />
            </span>
            <Remove label="Remove video" onClick={() => onVideo?.([])} />
          </span>
        )}
        {files.length < max && <Add icon={ImagePlus} label="Add photos" accept="image/*" multiple onAdd={addPhotos} />}
        {onVideo && !clip && <Add icon={Video} label="Add a video" accept="video/mp4,video/webm,video/quicktime" onAdd={addVideo} />}
      </div>
      {hint && <p className="mt-2.5 text-sm text-muted">{hint}</p>}
    </fieldset>
  )
}

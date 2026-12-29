"use client"

import { ChevronLeft, ChevronRight, ImagePlus, X } from "lucide-react"
import { Dialog } from "radix-ui"
import { useEffect, useMemo } from "react"
import { toast } from "sonner"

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

const MAX_MB = 10

export const PhotoPicker = ({
  files,
  onChange,
  max = 5,
  label,
  hint,
}: {
  files: File[]
  onChange: (files: File[]) => void
  max?: number
  label: string
  hint?: string
}) => {
  const previews = useMemo(() => files.map((file) => URL.createObjectURL(file)), [files])
  useEffect(() => () => previews.forEach((url) => URL.revokeObjectURL(url)), [previews])
  const add = (list: FileList | null) => {
    const chosen = [...(list ?? [])]
    const good = chosen.filter((file) => file.type.startsWith("image/") && file.size <= MAX_MB * 1024 * 1024)
    if (good.length < chosen.length) toast.error(`Choose photos of up to ${MAX_MB} MB`)
    onChange([...files, ...good].slice(0, max))
  }
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium">{label}</legend>
      <div className="flex flex-wrap gap-2.5">
        {previews.map((url, index) => (
          <span key={url} className="relative animate-pop">
            <img src={url} alt="" className="size-20 rounded-lg object-cover" />
            <button
              type="button"
              onClick={() => onChange(files.filter((_, other) => other !== index))}
              aria-label="Remove photo"
              className="absolute -right-1.5 -top-1.5 grid size-6 place-items-center rounded-full bg-ink text-white shadow"
            >
              <X className="size-3.5" />
            </button>
          </span>
        ))}
        {files.length < max && (
          <label className="grid size-20 cursor-pointer place-items-center rounded-lg border border-dashed border-[#b9c2c7] text-muted transition-colors focus-within:border-role hover:border-role hover:bg-role-soft hover:text-role">
            <ImagePlus className="size-6" aria-hidden />
            <span className="sr-only">Add photos</span>
            <input
              type="file"
              accept="image/*"
              multiple
              className="sr-only"
              onChange={(event) => {
                add(event.target.files)
                event.target.value = ""
              }}
            />
          </label>
        )}
      </div>
      {hint && <p className="mt-1.5 text-[13px] text-muted">{hint}</p>}
    </fieldset>
  )
}

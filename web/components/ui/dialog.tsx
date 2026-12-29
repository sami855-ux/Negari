"use client"

import clsx from "clsx"
import { X } from "lucide-react"
import { AlertDialog, Dialog as Radix } from "radix-ui"
import type { ReactNode } from "react"
import { Button } from "./button"

const overlay = "fixed inset-0 z-[1000] animate-fade bg-ink/45"
const panel =
  "fixed inset-x-0 bottom-0 z-[1001] max-h-[92dvh] w-full animate-rise overflow-y-auto rounded-t-2xl bg-card p-6 shadow-2xl sm:inset-auto sm:left-1/2 sm:top-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2 sm:animate-pop sm:rounded-2xl"

export const Dialog = ({
  open,
  onClose,
  title,
  description,
  wide,
  children,
}: {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  wide?: boolean
  children: ReactNode
}) => (
  <Radix.Root open={open} onOpenChange={(next) => !next && onClose()}>
    <Radix.Portal>
      <Radix.Overlay className={overlay} />
      <Radix.Content className={clsx(panel, wide ? "sm:max-w-3xl" : "sm:max-w-md")} {...(!description && { "aria-describedby": undefined })}>
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <Radix.Title className="text-lg font-semibold">{title}</Radix.Title>
            {description && <Radix.Description className="mt-1 text-sm text-muted">{description}</Radix.Description>}
          </div>
          <Radix.Close className="-mr-2 -mt-1 grid size-9 place-items-center rounded-lg text-muted hover:bg-wash hover:text-ink" aria-label="Close">
            <X className="size-5" />
          </Radix.Close>
        </div>
        {children}
      </Radix.Content>
    </Radix.Portal>
  </Radix.Root>
)

export const Confirm = ({
  open,
  onClose,
  onConfirm,
  title,
  description,
  action,
  busy,
}: {
  open: boolean
  onClose: () => void
  onConfirm: () => void
  title: string
  description: string
  action: string
  busy?: boolean
}) => (
  <AlertDialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
    <AlertDialog.Portal>
      <AlertDialog.Overlay className={overlay} />
      <AlertDialog.Content className={clsx(panel, "sm:max-w-sm")}>
        <AlertDialog.Title className="text-lg font-semibold">{title}</AlertDialog.Title>
        <AlertDialog.Description className="mt-1.5 text-[15px] leading-relaxed text-muted">{description}</AlertDialog.Description>
        <div className="mt-6 flex justify-end gap-2">
          <AlertDialog.Cancel asChild>
            <Button look="plain">Cancel</Button>
          </AlertDialog.Cancel>
          <Button look="danger" onClick={onConfirm} busy={busy}>
            {action}
          </Button>
        </div>
      </AlertDialog.Content>
    </AlertDialog.Portal>
  </AlertDialog.Root>
)

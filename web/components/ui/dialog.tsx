"use client"

import clsx from "clsx"
import { X } from "lucide-react"
import { AlertDialog, Dialog as Radix } from "radix-ui"
import type { ReactNode } from "react"
import { Button } from "./button"

const overlay = "fixed inset-0 z-[1000] animate-fade bg-ink/45"
const panel =
  "fixed inset-x-2 bottom-2 z-[1001] max-h-[92dvh] animate-rise overflow-y-auto rounded-4xl bg-white p-6 shadow-float outline-none sm:inset-auto sm:left-1/2 sm:top-1/2 sm:w-full sm:-translate-x-1/2 sm:-translate-y-1/2 sm:animate-pop sm:p-8"

export const Dialog = ({
  open,
  onClose,
  title,
  description,
  wide,
  isBare,
  children,
}: {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  wide?: boolean
  isBare?: boolean
  children: ReactNode
}) => (
  <Radix.Root open={open} onOpenChange={(next) => !next && onClose()}>
    <Radix.Portal>
      <Radix.Overlay className={overlay} />
      <Radix.Content className={clsx(panel, wide ? "sm:max-w-3xl" : "sm:max-w-md")} {...(!description && { "aria-describedby": undefined })}>
        <div className={clsx("flex items-start justify-between gap-4", isBare ? "h-0" : "mb-6")}>
          <div>
            <Radix.Title className="text-[22px] font-semibold leading-tight">{title}</Radix.Title>
            {description && <Radix.Description className="mt-1.5 text-[15px] text-muted">{description}</Radix.Description>}
          </div>
          <Radix.Close className="-mr-2 -mt-1.5 grid size-10 shrink-0 place-items-center rounded-full bg-fill hover:bg-press" aria-label="Close">
            <X className="size-5" />
          </Radix.Close>
        </div>
        {children}
      </Radix.Content>
    </Radix.Portal>
  </Radix.Root>
)

/** A page that slides in beside the one below it. */
export const Side = ({ open, onClose, title, tools, children }: { open: boolean; onClose: () => void; title: string; tools?: ReactNode; children: ReactNode }) => (
  <Radix.Root open={open} onOpenChange={(next) => !next && onClose()}>
    <Radix.Portal>
      <Radix.Overlay className="fixed inset-0 z-[900] animate-fade bg-ink/30" />
      <Radix.Content
        aria-describedby={undefined}
        className="fixed inset-y-3 right-3 z-[901] flex w-[min(38rem,calc(100vw-1.5rem))] animate-slide flex-col overflow-hidden rounded-4xl bg-white shadow-float outline-none"
      >
        <Radix.Title className="sr-only">{title}</Radix.Title>
        <div className="flex shrink-0 items-center gap-2 p-4">
          <Radix.Close className="grid size-10 place-items-center rounded-full bg-fill hover:bg-press" aria-label="Close">
            <X className="size-5" />
          </Radix.Close>
          {tools}
        </div>
        <div className="grow overflow-y-auto overscroll-contain px-6 pb-8">{children}</div>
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
      <AlertDialog.Content className={clsx(panel, "sm:max-w-md")}>
        <AlertDialog.Title className="text-[22px] font-semibold leading-tight">{title}</AlertDialog.Title>
        <AlertDialog.Description className="mt-2 leading-relaxed text-muted">{description}</AlertDialog.Description>
        <div className="mt-7 grid grid-cols-2 gap-2">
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

export const DialogActions = ({ onClose, children }: { onClose: () => void; children: ReactNode }) => (
  <div className="flex gap-2 pt-1 *:flex-1">
    <Button look="plain" onClick={onClose}>
      Cancel
    </Button>
    {children}
  </div>
)

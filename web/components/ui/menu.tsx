"use client"

import clsx from "clsx"
import { DropdownMenu, Popover as RadixPopover } from "radix-ui"
import type { ComponentProps, ReactNode } from "react"

const surface = "z-[1000] animate-pop rounded-3xl bg-white shadow-float outline-none"

export const Menu = ({ trigger, children }: { trigger: ReactNode; children: ReactNode }) => (
  <DropdownMenu.Root>
    <DropdownMenu.Trigger asChild>{trigger}</DropdownMenu.Trigger>
    <DropdownMenu.Portal>
      <DropdownMenu.Content align="end" sideOffset={8} collisionPadding={12} className={clsx(surface, "min-w-56 p-2")}>
        {children}
      </DropdownMenu.Content>
    </DropdownMenu.Portal>
  </DropdownMenu.Root>
)

export const MenuItem = ({ danger, className, ...props }: ComponentProps<typeof DropdownMenu.Item> & { danger?: boolean }) => (
  <DropdownMenu.Item
    className={clsx(
      "flex cursor-pointer items-center gap-3 rounded-2xl px-3.5 py-2.5 text-[15px] font-medium outline-none data-[highlighted]:bg-fill [&_svg]:size-4.5",
      danger && "text-danger data-[highlighted]:!bg-danger-soft",
      className
    )}
    {...props}
  />
)

type PopoverProps = { trigger: ReactNode; open: boolean; onOpenChange: (open: boolean) => void; label: string; children: ReactNode }

export const Popover = ({ trigger, open, onOpenChange, label, children }: PopoverProps) => (
  <RadixPopover.Root open={open} onOpenChange={onOpenChange}>
    <RadixPopover.Trigger asChild>{trigger}</RadixPopover.Trigger>
    <RadixPopover.Portal>
      <RadixPopover.Content
        align="end"
        sideOffset={8}
        collisionPadding={12}
        aria-label={label}
        className={clsx(surface, "flex max-h-[min(36rem,80dvh)] w-[min(25rem,calc(100vw-1.5rem))] flex-col overflow-hidden")}
      >
        {children}
      </RadixPopover.Content>
    </RadixPopover.Portal>
  </RadixPopover.Root>
)

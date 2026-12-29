"use client"

import clsx from "clsx"
import { DropdownMenu } from "radix-ui"
import type { ComponentProps, ReactNode } from "react"

export const Menu = ({ trigger, children }: { trigger: ReactNode; children: ReactNode }) => (
  <DropdownMenu.Root>
    <DropdownMenu.Trigger asChild>{trigger}</DropdownMenu.Trigger>
    <DropdownMenu.Portal>
      <DropdownMenu.Content align="end" sideOffset={6} className="z-[1000] min-w-48 animate-pop rounded-xl border border-line bg-card p-1 shadow-xl">
        {children}
      </DropdownMenu.Content>
    </DropdownMenu.Portal>
  </DropdownMenu.Root>
)

export const MenuItem = ({ danger, className, ...props }: ComponentProps<typeof DropdownMenu.Item> & { danger?: boolean }) => (
  <DropdownMenu.Item
    className={clsx(
      "flex cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-sm outline-none data-[highlighted]:bg-wash [&_svg]:size-4",
      danger && "text-danger",
      className
    )}
    {...props}
  />
)

"use client"

import { Menu as MenuIcon } from "lucide-react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Menu, MenuItem } from "@/components/ui/menu"

export const SiteMenu = ({ links }: { links: string[][] }) => {
  const router = useRouter()
  return (
    <Menu
      trigger={
        <Button look="plain" size="icon" className="!size-11 md:!hidden" aria-label="Menu">
          <MenuIcon className="size-5" />
        </Button>
      }
    >
      {links.map(([href, label]) => (
        <MenuItem key={href} onSelect={() => router.push(href)}>
          {label}
        </MenuItem>
      ))}
    </Menu>
  )
}

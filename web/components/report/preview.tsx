"use client"

import { ChevronDown, ChevronUp, Maximize2 } from "lucide-react"
import { useSearchParams } from "next/navigation"
import { useCallback, useEffect, useEffectEvent, useRef } from "react"
import { Button, LinkButton } from "@/components/ui/button"
import { Side } from "@/components/ui/dialog"
import { ReportDetail } from "./report-detail"

const addressWith = (id: string | null) => {
  const next = new URLSearchParams(window.location.search)
  if (id) next.set("open", id)
  else next.delete("open")
  const text = next.toString()
  return text ? `?${text}` : window.location.pathname
}

/** The open report is part of the address, so a link and the back button work. */
export const usePreview = () => {
  const openId = useSearchParams().get("open")
  const isOurs = useRef(false)
  const open = useCallback((id: string) => {
    const isOpen = new URLSearchParams(window.location.search).has("open")
    window.history[isOpen ? "replaceState" : "pushState"](null, "", addressWith(id))
    isOurs.current ||= !isOpen
  }, [])
  const close = useCallback(() => {
    if (isOurs.current) window.history.back()
    else window.history.replaceState(null, "", addressWith(null))
    isOurs.current = false
  }, [])
  return { openId, open, close }
}

const isTyping = (target: EventTarget | null) => target instanceof HTMLElement && Boolean(target.closest("input, textarea, select, [role=menu]"))

type Props = { openId: string | null; ids: string[]; onOpen: (id: string) => void; onClose: () => void }

export const Preview = ({ openId, ids, onOpen, onClose }: Props) => {
  const index = openId ? ids.indexOf(openId) : -1
  const move = (step: number) => ids[index + step] && onOpen(ids[index + step])
  const press = useEffectEvent((event: KeyboardEvent) => {
    if (index < 0 || isTyping(event.target) || document.querySelectorAll("[role=dialog], [role=alertdialog]").length > 1) return
    if (event.key === "j") move(1)
    if (event.key === "k") move(-1)
  })
  useEffect(() => {
    const listen = (event: KeyboardEvent) => press(event)
    window.addEventListener("keydown", listen)
    return () => window.removeEventListener("keydown", listen)
  }, [])
  return (
    <Side
      open={Boolean(openId)}
      onClose={onClose}
      title="Report"
      tools={
        <>
          {index >= 0 && (
            <>
              <Button look="plain" size="icon" aria-label="Report before" title="Report before (K)" disabled={index === 0} onClick={() => move(-1)}>
                <ChevronUp className="size-5" />
              </Button>
              <Button look="plain" size="icon" aria-label="Next report" title="Next report (J)" disabled={index === ids.length - 1} onClick={() => move(1)}>
                <ChevronDown className="size-5" />
              </Button>
            </>
          )}
          <LinkButton look="plain" size="sm" href={`/reports/${openId}`} className="ml-auto !h-10">
            <Maximize2 className="size-4" />
            Full page
          </LinkButton>
        </>
      }
    >
      {openId && <ReportDetail key={openId} id={openId} isBeside onGone={onClose} onMoved={onOpen} />}
    </Side>
  )
}

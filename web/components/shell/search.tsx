"use client"

import clsx from "clsx"
import { ArrowRight, CornerDownLeft, type LucideIcon, Plus, Search as SearchIcon } from "lucide-react"
import { useRouter } from "next/navigation"
import { Dialog } from "radix-ui"
import { type KeyboardEvent, type ReactNode, useEffect, useEffectEvent, useId, useState } from "react"
import { Ring } from "@/components/ring"
import { Avatar } from "@/components/ui/bits"
import { query } from "@/lib/api"
import { REPORTS_TITLE, ROLES, STATUSES, place } from "@/lib/format"
import { useDebounced, useList } from "@/lib/hooks"
import type { Me, Report, User } from "@/lib/types"
import { HELP, groupsFor, setupFor } from "./nav"

type Hit = { key: string; group: string; label: string; note?: string; href: string; mark: ReactNode }

const Mark = ({ icon: Icon }: { icon: LucideIcon }) => (
  <span className="grid size-11 shrink-0 place-items-center rounded-full bg-fill">
    <Icon className="size-5" />
  </span>
)

const useHits = (me: Me, text: string, isOpen: boolean): { hits: Hit[]; isLoading: boolean } => {
  const q = useDebounced(text.trim(), 180)
  const isLong = isOpen && q.length > 1
  const reports = useList<Report>(isLong ? `/reports${query({ q, pageSize: 6 })}` : null)
  const people = useList<User>(isLong && me.permissions.canViewUsers ? `/users${query({ q, pageSize: 4 })}` : null)
  const typed = text.trim().toLowerCase()
  const pages = [...groupsFor(me).flat().filter(({ also }) => !also), ...(typed ? setupFor(me) : []), HELP].filter((page, index, all) => all.findIndex(({ href }) => href === page.href) === index).filter(({ label }) => label.toLowerCase().includes(typed))
  const hits: Hit[] = [
    ...(me.role === "CITIZEN" && "report a problem".includes(typed)
      ? [{ key: "new", group: "Go to", label: "Report a problem", href: "/reports/new", mark: <Mark icon={Plus} /> }]
      : []),
    ...pages.slice(0, typed ? 4 : 8).map(({ href, label, icon }) => ({ key: href, group: "Go to", label, href, mark: <Mark icon={icon} /> })),
    ...(isLong
      ? (reports.data?.data ?? []).map((report) => ({
          key: report.id,
          group: REPORTS_TITLE[me.role],
          label: report.title,
          note: [report.code, STATUSES[report.status], place(report)].join(", "),
          href: `/reports/${report.id}`,
          mark: <Ring report={report} className="size-11" />,
        }))
      : []),
    ...(isLong
      ? (people.data?.data ?? []).map((user) => ({
          key: user.id,
          group: "People",
          label: user.username,
          note: [ROLES[user.role].name, user.email ?? user.phone].filter(Boolean).join(", "),
          href: `/people/${user.id}`,
          mark: <Avatar person={user} />,
        }))
      : []),
  ]
  return { hits, isLoading: isLong && reports.isFetching }
}

/** One field that finds pages, reports and people. Ctrl K opens it from anywhere. */
export const Search = ({ me }: { me: Me }) => {
  const router = useRouter()
  const list = useId()
  const [isOpen, setIsOpen] = useState(false)
  const [text, setText] = useState("")
  const [index, setIndex] = useState(0)
  const { hits, isLoading } = useHits(me, text, isOpen)
  const active = Math.min(index, hits.length - 1)

  const show = (open: boolean) => {
    setIsOpen(open)
    setText("")
    setIndex(0)
  }
  const shortcut = useEffectEvent((event: globalThis.KeyboardEvent) => {
    if (event.key.toLowerCase() !== "k" || !(event.ctrlKey || event.metaKey)) return
    event.preventDefault()
    show(!isOpen)
  })
  useEffect(() => {
    const listen = (event: globalThis.KeyboardEvent) => shortcut(event)
    window.addEventListener("keydown", listen)
    return () => window.removeEventListener("keydown", listen)
  }, [])

  const go = (hit?: Hit) => {
    if (!hit) return
    show(false)
    router.push(hit.href)
  }
  const press = (event: KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key]
    if (step) {
      event.preventDefault()
      setIndex((active + step + hits.length) % Math.max(1, hits.length))
    }
    if (event.key === "Enter" && !event.nativeEvent.isComposing) {
      event.preventDefault()
      go(hits[active])
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => show(true)}
        aria-label="Search"
        className="flex h-11 items-center gap-3 rounded-full bg-fill text-[15px] text-muted transition-colors hover:bg-press max-sm:w-11 max-sm:justify-center sm:w-72 sm:pl-4.5 sm:pr-2.5"
      >
        <SearchIcon className="size-4.5 shrink-0 max-sm:text-ink" />
        <span className="grow text-left max-sm:hidden">Search</span>
        <kbd className="rounded-full bg-white px-2.5 py-1 font-sans text-xs font-medium max-lg:hidden">Ctrl K</kbd>
      </button>
      <Dialog.Root open={isOpen} onOpenChange={show}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[1000] animate-fade bg-ink/35" />
          <Dialog.Content
            aria-describedby={undefined}
            className="fixed inset-x-3 top-3 z-[1001] mx-auto flex max-h-[min(38rem,85dvh)] max-w-xl animate-pop flex-col overflow-hidden rounded-4xl bg-white shadow-float outline-none sm:top-[12vh]"
          >
            <Dialog.Title className="sr-only">Search</Dialog.Title>
            <div className="flex items-center gap-3 px-6 pt-1">
              <SearchIcon className={clsx("size-5.5 shrink-0 text-muted", isLoading && "animate-pulse")} aria-hidden />
              <input
                autoFocus
                value={text}
                onChange={(event) => {
                  setText(event.target.value)
                  setIndex(0)
                }}
                onKeyDown={press}
                placeholder={me.permissions.canViewUsers ? "Find reports, people and pages" : "Find reports and pages"}
                aria-label="Search"
                role="combobox"
                aria-expanded
                aria-controls={list}
                aria-activedescendant={hits[active] && `${list}-${active}`}
                className="h-16 min-w-0 grow bg-transparent text-lg placeholder:text-faint focus:outline-none"
              />
            </div>
            <ul id={list} role="listbox" aria-label="Results" className="min-h-0 grow overflow-y-auto px-3 pb-3">
              {hits.map((hit, position) => (
                <li key={hit.key} role="presentation">
                  {hit.group !== hits[position - 1]?.group && <p className="px-3 pb-1.5 pt-3 text-sm text-muted">{hit.group}</p>}
                  <div
                    id={`${list}-${position}`}
                    role="option"
                    aria-selected={position === active}
                    onClick={() => go(hit)}
                    onPointerMove={() => setIndex(position)}
                    ref={(row) => {
                      if (position === active) row?.scrollIntoView({ block: "nearest" })
                    }}
                    className="flex cursor-pointer items-center gap-4 rounded-3xl p-2 pr-4 aria-selected:bg-role-soft"
                  >
                    {hit.mark}
                    <span className="min-w-0 grow">
                      <span className="block truncate font-medium">{hit.label}</span>
                      {hit.note && <span className="block truncate text-sm text-muted">{hit.note}</span>}
                    </span>
                    {position === active ? <CornerDownLeft className="size-4 text-role" aria-hidden /> : <ArrowRight className="size-4 text-faint" aria-hidden />}
                  </div>
                </li>
              ))}
              {!hits.length && !isLoading && <li className="px-4 py-10 text-center text-muted">Nothing matches &ldquo;{text}&rdquo;.</li>}
            </ul>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  )
}

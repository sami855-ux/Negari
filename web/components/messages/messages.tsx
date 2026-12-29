"use client"

import { useQueryClient } from "@tanstack/react-query"
import clsx from "clsx"
import { CheckCheck, ChevronLeft, ImagePlus, MessageSquare, PenLine, SendHorizontal, Trash2, X } from "lucide-react"
import { type FormEvent, type KeyboardEvent, useEffect, useMemo, useRef, useState } from "react"
import { PhotoViewer, type Viewing } from "@/components/report/photos"
import { useSocket } from "@/components/shell/live"
import { Avatar, Empty, Failed, PageHeader, RoleTag, Rows, Skeleton } from "@/components/ui/bits"
import { Button } from "@/components/ui/button"
import { Dialog } from "@/components/ui/dialog"
import { SearchInput } from "@/components/ui/field"
import { api, toForm } from "@/lib/api"
import { ROLES, ago, clock, date } from "@/lib/format"
import { useFilters, useGet, useSend } from "@/lib/hooks"
import { shrink } from "@/lib/shrink"
import type { Contact, Conversation, Message } from "@/lib/types"

const NewMessage = ({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (id: string) => void }) => {
  const [q, setQ] = useState("")
  const { data } = useGet<Contact[]>(open ? `/users/contacts?q=${encodeURIComponent(q)}` : null)
  return (
    <Dialog open={open} onClose={onClose} title="New message">
      <SearchInput value={q} onChange={setQ} placeholder="Find a person" />
      <ul className="-mx-3 mt-3 max-h-96 overflow-y-auto">
        {data?.map((person) => (
          <li key={person.id}>
            <button type="button" onClick={() => onPick(person.id)} className="flex w-full items-center gap-4 rounded-3xl p-3 text-left hover:bg-fill">
              <Avatar person={person} online={person.isOnline} />
              <span>
                <span className="block font-semibold leading-tight">{person.username}</span>
                <RoleTag role={person.role} />
              </span>
            </button>
          </li>
        ))}
        {data?.length === 0 && (
          <li className="px-3 py-8 text-center text-muted">{q ? "Nobody by that name." : "You can write to the people who work on your reports."}</li>
        )}
      </ul>
    </Dialog>
  )
}

const Bubble = ({ message, onPhoto, onDelete }: { message: Message; onPhoto: (image: string) => void; onDelete: () => void }) => (
  <div className={clsx("group flex items-end gap-2", message.isMine && "flex-row-reverse")}>
    <div
      className={clsx(
        "max-w-[min(34rem,82%)] rounded-3xl px-4.5 py-3 leading-relaxed [overflow-wrap:anywhere]",
        message.isMine ? "rounded-br-lg bg-role text-white" : "rounded-bl-lg bg-white"
      )}
    >
      {message.image && (
        <button type="button" onClick={() => onPhoto(message.image!)} aria-label="Open photo" className="-mx-2 my-1 block rounded-2xl">
          <img src={message.image} alt="" className="max-h-72 rounded-2xl" />
        </button>
      )}
      {message.text && <p className="whitespace-pre-line">{message.text}</p>}
      <p className={clsx("mt-0.5 flex items-center justify-end gap-1 text-xs tabular-nums", message.isMine ? "text-white/80" : "text-muted")}>
        {clock(message.createdAt)}
        {message.isMine && message.isRead && <CheckCheck className="size-3.5" aria-label="Read" />}
      </p>
    </div>
    {message.isMine && (
      <button
        type="button"
        onClick={onDelete}
        aria-label="Delete message"
        className="grid size-9 place-items-center rounded-full text-muted opacity-0 transition-opacity hover:bg-white hover:text-danger focus-visible:opacity-100 group-hover:opacity-100"
      >
        <Trash2 className="size-4" />
      </button>
    )}
  </div>
)

const Chat = ({ userId, onBack }: { userId: string; onBack: () => void }) => {
  const client = useQueryClient()
  const socket = useSocket()
  const path = `/messages/with/${userId}`
  const { data, error, refetch } = useGet<{ with: Contact; messages: Message[] }>(path)
  const [text, setText] = useState("")
  const [photo, setPhoto] = useState<File | null>(null)
  const [viewing, setViewing] = useState<Viewing>(null)
  const [isTyping, setIsTyping] = useState(false)
  const end = useRef<HTMLDivElement>(null)
  const lastTyped = useRef(0)
  const { send, isPending } = useSend({
    onDone: () => {
      setText("")
      setPhoto(null)
    },
    refresh: ["/messages"],
  })
  const remove = useSend({ refresh: ["/messages"] })
  const messages = data?.messages
  const last = messages?.at(-1)
  const hasUnread = messages?.some(({ isMine, isRead }) => !isMine && !isRead)

  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" })
  }, [last?.id, isTyping])

  useEffect(() => {
    if (!hasUnread) return
    api(`${path}/read`, { method: "POST" })
      .then(() => client.invalidateQueries({ queryKey: ["/messages"] }))
      .catch(() => {})
  }, [client, hasUnread, last?.id, path])

  useEffect(() => {
    if (!socket) return
    let timer: ReturnType<typeof setTimeout>
    const typing = ({ userId: from }: { userId: string }) => {
      if (from !== userId) return
      setIsTyping(true)
      clearTimeout(timer)
      timer = setTimeout(() => setIsTyping(false), 2500)
    }
    const stop = () => setIsTyping(false)
    socket.on("typing", typing)
    socket.on("message", stop)
    return () => {
      clearTimeout(timer)
      socket.off("typing", typing)
      socket.off("message", stop)
    }
  }, [socket, userId])

  const submit = (event?: FormEvent) => {
    event?.preventDefault()
    if ((!text.trim() && !photo) || isPending) return
    send({ path, body: photo ? toForm({ text }, { image: [photo] }) : { text } })
  }
  const write = (value: string) => {
    setText(value)
    if (Date.now() - lastTyped.current < 1500) return
    lastTyped.current = Date.now()
    socket?.emit("typing", userId)
  }
  const press = (event: KeyboardEvent) => {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return
    event.preventDefault()
    submit()
  }

  if (error) return <Failed error={error} retry={refetch} />
  const other = data?.with
  return (
    <>
      <header className="flex items-center gap-3.5 px-5 py-4">
        <Button look="quiet" size="icon" onClick={onBack} aria-label="Back to all messages" className="-ml-2 md:hidden">
          <ChevronLeft className="size-5" />
        </Button>
        {other ? (
          <>
            <Avatar person={other} online={other.isOnline} />
            <div>
              <p className="font-semibold leading-tight">{other.username}</p>
              <p className="text-[15px] text-muted">
                {ROLES[other.role].name}
                {other.isOnline ? ", online" : other.lastSeen ? `, last here ${ago(other.lastSeen)}` : ""}
              </p>
            </div>
          </>
        ) : (
          <Skeleton className="h-9 w-40" />
        )}
      </header>
      <div className="grow space-y-2 overflow-y-auto px-4 py-3 sm:px-5">
        {messages?.length === 0 && <p className="py-10 text-center text-muted">Say hello to {other?.username}.</p>}
        {messages?.map((message, index) => {
          const isNewDay = date(message.createdAt) !== (messages[index - 1] && date(messages[index - 1].createdAt))
          return (
            <div key={message.id} className="space-y-2">
              {isNewDay && <p className="py-3 text-center text-sm text-muted">{date(message.createdAt)}</p>}
              <Bubble
                message={message}
                onPhoto={(image) => setViewing({ images: [image], index: 0 })}
                onDelete={() => remove.send({ path: `/messages/${message.id}`, method: "DELETE" })}
              />
            </div>
          )
        })}
        {isTyping && (
          <p className="flex w-fit animate-pop items-center gap-1.5 rounded-3xl rounded-bl-lg bg-white px-5 py-4" role="status">
            <span className="sr-only">{other?.username.split(" ")[0]} is writing</span>
            {[0, 1, 2].map((dot) => (
              <span key={dot} className="size-2 animate-bounce rounded-full bg-faint" style={{ animationDelay: `${dot * 120}ms` }} aria-hidden />
            ))}
          </p>
        )}
        <div ref={end} />
      </div>
      <form onSubmit={submit} className="p-3">
        {photo && (
          <p className="mb-2 flex items-center gap-3 rounded-3xl bg-white px-5 py-3 text-[15px]">
            <span className="grow truncate">{photo.name}</span>
            <button type="button" onClick={() => setPhoto(null)} aria-label="Remove photo">
              <X className="size-4" />
            </button>
          </p>
        )}
        <div className="flex items-end gap-1 rounded-[1.75rem] bg-white p-1.5 has-[textarea:focus]:shadow-lift">
          <label className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-muted hover:bg-fill hover:text-ink has-focus-visible:outline-2 has-focus-visible:outline-role">
            <ImagePlus className="size-5" aria-hidden />
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              aria-label="Add a photo"
              onChange={async ({ target }) => {
                const file = target.files?.[0]
                target.value = ""
                if (file) setPhoto(await shrink(file))
              }}
            />
          </label>
          <textarea
            value={text}
            onChange={(event) => write(event.target.value)}
            onKeyDown={press}
            rows={1}
            maxLength={4000}
            placeholder="Write a message"
            aria-label="Message"
            className="field-sizing-content max-h-40 min-h-11 min-w-0 grow resize-none bg-transparent px-2 py-2.5 leading-normal placeholder:text-faint focus:outline-none"
          />
          <Button type="submit" size="icon" className="!size-11" busy={isPending} disabled={!text.trim() && !photo} aria-label="Send">
            {!isPending && <SendHorizontal className="size-4.5" />}
          </Button>
        </div>
      </form>
      <PhotoViewer viewing={viewing} onChange={setViewing} />
    </>
  )
}

export const Messages = () => {
  const { get, set } = useFilters()
  const selected = get("with")
  const [isNew, setIsNew] = useState(false)
  const [q, setQ] = useState("")
  const { data, error, refetch } = useGet<Conversation[]>("/messages")
  const talks = useMemo(() => data?.filter((talk) => talk.with.username.toLowerCase().includes(q.toLowerCase())), [data, q])
  return (
    <>
      <PageHeader title="Messages">
        <Button onClick={() => setIsNew(true)}>
          <PenLine className="size-4.5" />
          New message
        </Button>
      </PageHeader>
      <div className="grid h-[calc(100dvh-20.5rem)] min-h-105 grid-cols-1 gap-6 md:grid-cols-[18rem_minmax(0,1fr)] lg:h-[calc(100dvh-15rem)] xl:grid-cols-[22rem_minmax(0,1fr)]">
        <div className={clsx("min-h-0 flex-col md:flex", selected ? "hidden" : "flex")}>
          <SearchInput value={q} onChange={setQ} placeholder="Find a conversation" className="mb-3" />
          {error ? (
            <Failed error={error} retry={refetch} />
          ) : !talks ? (
            <Rows count={4} />
          ) : talks.length ? (
            <ul className="-mx-2 min-h-0 grow space-y-1 overflow-y-auto">
              {talks.map((talk) => (
                <li key={talk.id}>
                  <button
                    type="button"
                    onClick={() => set({ with: talk.with.id })}
                    aria-current={selected === talk.with.id}
                    className="flex w-full items-center gap-4 rounded-3xl p-3 text-left transition-colors hover:bg-hover focus-visible:-outline-offset-2 aria-[current=true]:bg-role-soft"
                  >
                    <Avatar person={talk.with} size="lg" online={talk.with.isOnline} />
                    <span className="min-w-0 grow">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="truncate font-semibold">{talk.with.username}</span>
                        <span className="shrink-0 text-sm text-muted">{ago(talk.last.createdAt)}</span>
                      </span>
                      <span className="flex items-center justify-between gap-2">
                        <span className={clsx("truncate text-[15px]", talk.unread ? "font-medium" : "text-muted")}>
                          {talk.last.isMine && "You: "}
                          {talk.last.text ?? "Photo"}
                        </span>
                        {talk.unread > 0 && (
                          <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-role px-1.5 text-xs font-semibold text-white">{talk.unread}</span>
                        )}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <Empty icon={MessageSquare} title={q ? "No match" : "No messages yet"} />
          )}
        </div>
        <div className={clsx("panel min-h-0 min-w-0 flex-col overflow-hidden", selected ? "flex" : "hidden md:flex")}>
          {selected ? (
            <Chat key={selected} userId={selected} onBack={() => set({ with: null })} />
          ) : (
            <div className="grid grow place-content-center">
              <Empty icon={MessageSquare} title="Choose a conversation" />
            </div>
          )}
        </div>
      </div>
      <NewMessage
        open={isNew}
        onClose={() => setIsNew(false)}
        onPick={(id) => {
          setIsNew(false)
          set({ with: id })
        }}
      />
    </>
  )
}

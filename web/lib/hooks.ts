"use client"

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useCallback, useEffect, useState } from "react"
import { toast } from "sonner"
import { ApiError, api, request } from "./api"
import type { PageMeta } from "./types"

type GetOptions = { refetchInterval?: number; keep?: boolean }

export const useGet = <T>(path: string | null, { refetchInterval, keep }: GetOptions = {}) =>
  useQuery({
    queryKey: [path],
    queryFn: ({ signal }) => api<T>(path!, { signal }),
    enabled: path !== null,
    refetchInterval,
    placeholderData: keep ? keepPreviousData : undefined,
  })

export const useList = <T, M = PageMeta>(path: string | null) =>
  useQuery({
    queryKey: [path],
    queryFn: ({ signal }) => request<T[], M>(path!, { signal }),
    enabled: path !== null,
    placeholderData: keepPreviousData,
  })

type Call = { path: string; method?: string; body?: unknown }

export const useSend = <T = unknown>({
  done,
  onDone,
  refresh = [],
}: { done?: string; onDone?: (data: T) => void; refresh?: string[] } = {}) => {
  const client = useQueryClient()
  const mutation = useMutation({
    mutationFn: ({ path, method = "POST", body }: Call) => api<T>(path, { method, body }),
    onSuccess: async (data) => {
      if (done) toast.success(done)
      onDone?.(data)
      await client.invalidateQueries({ predicate: ({ queryKey }) => refresh.some((start) => String(queryKey[0]).startsWith(start)) })
    },
    onError: (error) => {
      if (!(error instanceof ApiError) || !Object.keys(error.fields).length) toast.error(error.message)
    },
  })
  const fields = mutation.error instanceof ApiError ? mutation.error.fields : {}
  return { ...mutation, send: mutation.mutate, fields }
}

export const useFilters = () => {
  const router = useRouter()
  const pathname = usePathname()
  const search = useSearchParams()
  const get = (key: string) => search.get(key) ?? ""
  const set = useCallback(
    (changes: Record<string, string | number | null>) => {
      const next = new URLSearchParams(search)
      if (!("page" in changes)) next.delete("page")
      for (const [key, value] of Object.entries(changes)) {
        if (value === null || value === "") next.delete(key)
        else next.set(key, String(value))
      }
      const text = next.toString()
      router.replace(text ? `${pathname}?${text}` : pathname, { scroll: false })
    },
    [pathname, router, search]
  )
  return { get, set, page: Number(get("page")) || 1 }
}

export type Position = { latitude: number; longitude: number; accuracy: number }

/** Asks the browser where it is. The answer is null while it looks and after it gave up. */
export const usePosition = (isAsked = false) => {
  const [position, setPosition] = useState<Position | null>(null)
  const [state, setState] = useState<"idle" | "looking" | "found" | "failed">("idle")
  const locate = useCallback((onFound?: (position: Position) => void) => {
    if (!navigator.geolocation) return setState("failed")
    setState("looking")
    navigator.geolocation.getCurrentPosition(
      ({ coords: { latitude, longitude, accuracy } }) => {
        const found = { latitude, longitude, accuracy }
        setPosition(found)
        setState("found")
        onFound?.(found)
      },
      () => setState("failed"),
      { enableHighAccuracy: true, timeout: 12_000 }
    )
  }, [])
  useEffect(() => {
    if (!isAsked) return
    const timer = setTimeout(() => locate())
    return () => clearTimeout(timer)
  }, [isAsked, locate])
  return { position, state, locate }
}

export const useDebounced = <T>(value: T, delay = 300) => {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delay)
    return () => clearTimeout(timer)
  }, [value, delay])
  return settled
}

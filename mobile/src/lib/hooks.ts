import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useCallback, useEffect, useState } from "react"
import { toast } from "@/components/toast"
import { ApiError, api, request } from "./api"
import { explain } from "./i18n"
import type { Config, PageMeta } from "./types"

export const useGet = <T>(path: string | null, options: { staleTime?: number } = {}) =>
  useQuery({
    queryKey: [path],
    queryFn: ({ signal }) => api<T>(path!, { signal }),
    enabled: path !== null,
    ...options,
  })

export const useList = <T>(path: string | null) =>
  useQuery({
    queryKey: [path],
    queryFn: ({ signal }) => request<T[]>(path!, { signal }),
    enabled: path !== null,
    placeholderData: keepPreviousData,
  })

/** Loads the next page when someone scrolls to the end. */
export const usePages = <T extends { id: string }>(path: string | null) => {
  const result = useInfiniteQuery({
    queryKey: [path, "pages"],
    queryFn: ({ pageParam, signal }) => request<T[]>(`${path}${path!.includes("?") ? "&" : "?"}page=${pageParam}`, { signal }),
    initialPageParam: 1,
    getNextPageParam: ({ meta }: { meta: PageMeta }) => (meta.page < meta.pages ? meta.page + 1 : undefined),
    enabled: path !== null,
    placeholderData: keepPreviousData,
  })
  const seen = new Set<string>()
  const rows = result.data?.pages.flatMap(({ data }) => data).filter(({ id }) => !seen.has(id) && seen.add(id))
  const more = () => {
    if (result.hasNextPage && !result.isFetchingNextPage) result.fetchNextPage()
  }
  return { ...result, rows, meta: result.data?.pages[0]?.meta, more }
}

export const useConfig = () => useGet<Config>("/public/config", { staleTime: 60 * 60_000 }).data

export const useRefresh = () => {
  const client = useQueryClient()
  return useCallback(
    (...starts: string[]) =>
      client.invalidateQueries({ predicate: ({ queryKey }) => starts.some((start) => String(queryKey[0]).startsWith(start)) }),
    [client]
  )
}

type Call = { path: string; method?: string; body?: unknown }

export const useSend = <T = unknown>({
  done,
  onDone,
  refresh = [],
  quiet,
}: { done?: string; onDone?: (data: T) => void; refresh?: string[]; quiet?: boolean } = {}) => {
  const renew = useRefresh()
  const mutation = useMutation({
    mutationFn: ({ path, method = "POST", body }: Call) => api<T>(path, { method, body }),
    onSuccess: (data) => {
      if (done) toast.success(done)
      onDone?.(data)
      if (refresh.length) renew(...refresh)
    },
    onError: (error) => {
      if (!quiet && !(error instanceof ApiError && Object.keys(error.fields).length)) toast.error(explain(error))
    },
  })
  const fields = mutation.error instanceof ApiError ? mutation.error.fields : {}
  return { ...mutation, send: mutation.mutate, sendAsync: mutation.mutateAsync, fields }
}

export const useDebounced = <T>(value: T, delay = 300) => {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delay)
    return () => clearTimeout(timer)
  }, [value, delay])
  return settled
}

/** Pulling down shows the spinner only for the pull itself, not for quiet refreshes. */
export const usePull = (...refetch: (() => Promise<unknown>)[]) => {
  const [refreshing, setRefreshing] = useState(false)
  const onRefresh = async () => {
    setRefreshing(true)
    await Promise.allSettled(refetch.map((run) => run()))
    setRefreshing(false)
  }
  return { refreshing, onRefresh }
}

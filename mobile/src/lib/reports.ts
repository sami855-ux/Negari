import { type InfiniteData, type QueryClient, useQuery, useQueryClient } from "@tanstack/react-query"
import { api } from "./api"
import type { Report } from "./types"

const FRESH = 20_000
type Stored = Report | Report[] | { data: Report[] } | InfiniteData<{ data: Report[] }>

const ask = (id: string) => ({
  queryKey: [`/reports/${id}`],
  queryFn: ({ signal }: { signal: AbortSignal }) => api<Report>(`/reports/${id}`, { signal }),
  staleTime: FRESH,
})

const rowsOf = (stored?: Stored): Report[] => {
  if (!stored) return []
  if (Array.isArray(stored)) return stored
  if ("pages" in stored) return stored.pages.flatMap(({ data }) => data)
  return "data" in stored && Array.isArray(stored.data) ? stored.data : []
}

/** What any list on this phone already knows about a report. */
const known = (client: QueryClient, id: string) => {
  const lists = client.getQueriesData<Stored>({ predicate: ({ queryKey }) => /^\/reports(\?|\/feed|\/nearby)/.test(String(queryKey[0])) })
  for (const [, stored] of lists) {
    const found = rowsOf(stored).find((report) => report?.id === id)
    if (found) return found
  }
}

/** Opens with what a list already showed and fills in the rest. */
export const useReport = (id: string) => {
  const client = useQueryClient()
  return useQuery({ ...ask(id), placeholderData: () => known(client, id) })
}

/** Starts to load a report when the finger goes down, before the page opens. */
export const useWarmUp = () => {
  const client = useQueryClient()
  return (id: string) => {
    client.prefetchQuery(ask(id))
  }
}

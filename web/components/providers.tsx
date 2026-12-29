"use client"

import { QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { type ReactNode, useState } from "react"
import { Toaster } from "sonner"
import { ApiError } from "@/lib/api"
import { loadPage } from "@/lib/navigate"

const isRefusal = (error: Error) => error instanceof ApiError && error.status >= 400 && error.status < 500

const createClient = () =>
  new QueryClient({
    queryCache: new QueryCache({
      onError: (error) => {
        if (error instanceof ApiError && error.status === 401) loadPage("/login?expired=1")
      },
    }),
    defaultOptions: { queries: { staleTime: 30_000, retry: (tries, error) => tries < 2 && !isRefusal(error) } },
  })

export const Providers = ({ children }: { children: ReactNode }) => {
  const [client] = useState(createClient)
  return (
    <QueryClientProvider client={client}>
      {children}
      <Toaster
        position="bottom-right"
        toastOptions={{
          classNames: { toast: "!rounded-xl !border-line !font-sans !text-ink !shadow-lg", description: "!text-muted" },
        }}
      />
    </QueryClientProvider>
  )
}

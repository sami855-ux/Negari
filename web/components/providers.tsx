"use client"

import { QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { TriangleAlert } from "lucide-react"
import { type ReactNode, useState } from "react"
import { Toaster } from "sonner"
import { Done } from "@/components/done"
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
        position="top-center"
        offset={20}
        gap={10}
        toastOptions={{
          classNames: {
            toast: "!rounded-3xl !border-0 !px-5 !py-4 !font-sans !text-[15px] !text-ink !shadow-float",
            title: "!font-semibold",
            description: "!text-muted",
            actionButton: "!h-9 !rounded-full !bg-role !px-4 !font-semibold",
          },
        }}
        icons={{ success: <Done className="size-6 text-citizen" />, error: <TriangleAlert className="size-5 text-danger" /> }}
      />
    </QueryClientProvider>
  )
}

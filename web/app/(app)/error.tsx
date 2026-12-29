"use client"

import { Failed } from "@/components/ui/bits"

const ErrorPage = ({ reset }: { error: Error; reset: () => void }) => (
  <Failed error={new Error("Something went wrong on this page.")} retry={reset} />
)

export default ErrorPage

import type { ComponentProps } from "react"
import { Input } from "@/components/ui/field"

export const CodeInput = (props: Omit<ComponentProps<typeof Input>, "label">) => (
  <Input
    label="Code"
    name="code"
    inputMode="numeric"
    autoComplete="one-time-code"
    pattern="\d{6}"
    maxLength={6}
    required
    autoFocus
    className="!h-18 text-center !text-3xl font-semibold tracking-[0.4em] tabular-nums"
    {...props}
  />
)

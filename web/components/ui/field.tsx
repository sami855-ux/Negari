"use client"

import clsx from "clsx"
import { Eye, EyeOff, Search } from "lucide-react"
import { Switch as RadixSwitch } from "radix-ui"
import { type ComponentProps, type ReactNode, useEffect, useId, useRef, useState } from "react"
import { useDebounced } from "@/lib/hooks"

const box =
  "w-full rounded-lg border border-line bg-card px-3 text-[15px] text-ink transition-[border-color,box-shadow] placeholder:text-[#8b959b] hover:border-[#c9d0d4] focus:border-role focus:outline-none focus:ring-3 focus:ring-role-soft aria-invalid:border-danger"

type Labelled = { label: string; hint?: ReactNode; error?: string; hideLabel?: boolean }

export const Field = ({
  label,
  hint,
  error,
  hideLabel,
  children,
}: Labelled & { children: (props: { id: string; "aria-invalid"?: true; "aria-describedby"?: string }) => ReactNode }) => {
  const id = useId()
  const note = error ?? hint
  return (
    <div>
      <label htmlFor={id} className={hideLabel ? "sr-only" : "mb-1.5 block text-sm font-medium"}>
        {label}
      </label>
      {children({ id, "aria-invalid": error ? true : undefined, "aria-describedby": note ? `${id}-note` : undefined })}
      {note && (
        <p id={`${id}-note`} className={clsx("mt-1.5 text-[13px]", error ? "text-danger" : "text-muted")}>
          {note}
        </p>
      )}
    </div>
  )
}

export const Input = ({ label, hint, error, hideLabel, className, ...props }: ComponentProps<"input"> & Labelled) => (
  <Field {...{ label, hint, error, hideLabel }}>
    {(field) => <input {...field} {...props} className={clsx(box, "h-11", className)} />}
  </Field>
)

export const PasswordInput = ({ label, hint, error, ...props }: ComponentProps<"input"> & Labelled) => {
  const [shown, setShown] = useState(false)
  const Icon = shown ? EyeOff : Eye
  return (
    <Field {...{ label, hint, error }}>
      {(field) => (
        <div className="relative">
          <input {...field} {...props} type={shown ? "text" : "password"} className={clsx(box, "h-11 pr-11")} />
          <button
            type="button"
            onClick={() => setShown(!shown)}
            aria-label={shown ? "Hide password" : "Show password"}
            className="absolute inset-y-0 right-0 grid w-11 place-items-center text-muted hover:text-ink"
          >
            <Icon className="size-4.5" />
          </button>
        </div>
      )}
    </Field>
  )
}

export const Textarea = ({ label, hint, error, hideLabel, className, ...props }: ComponentProps<"textarea"> & Labelled) => (
  <Field {...{ label, hint, error, hideLabel }}>
    {(field) => <textarea rows={4} {...field} {...props} className={clsx(box, "py-2.5 leading-relaxed", className)} />}
  </Field>
)

export const Select = ({ label, hint, error, hideLabel, className, children, ...props }: ComponentProps<"select"> & Labelled) => (
  <Field {...{ label, hint, error, hideLabel }}>
    {(field) => (
      <select
        {...field}
        {...props}
        className={clsx(
          box,
          "h-11 appearance-none bg-[url('data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20viewBox=%220%200%2016%2016%22%20fill=%22none%22%20stroke=%22%2359636a%22%20stroke-width=%221.75%22%3E%3Cpath%20d=%22M4%206l4%204%204-4%22/%3E%3C/svg%3E')] bg-[length:16px] bg-[right_0.65rem_center] bg-no-repeat pr-9",
          className
        )}
      >
        {children}
      </select>
    )}
  </Field>
)

export const Switch = ({
  label,
  hint,
  checked,
  onChange,
  disabled,
}: {
  label: string
  hint?: string
  checked: boolean
  onChange: (value: boolean) => void
  disabled?: boolean
}) => {
  const id = useId()
  return (
    <div className="flex items-start justify-between gap-6">
      <label htmlFor={id}>
        <span className="block text-[15px] font-medium">{label}</span>
        {hint && <span className="mt-0.5 block text-sm text-muted">{hint}</span>}
      </label>
      <Toggle id={id} checked={checked} onChange={onChange} disabled={disabled} />
    </div>
  )
}

export const Toggle = ({
  checked,
  onChange,
  ...props
}: { checked: boolean; onChange: (value: boolean) => void } & Pick<
  ComponentProps<"button">,
  "id" | "disabled" | "aria-label"
>) => (
  <RadixSwitch.Root
    checked={checked}
    onCheckedChange={onChange}
    className="relative h-6 w-10 shrink-0 rounded-full bg-[#c3cacf] transition-colors data-[state=checked]:bg-role disabled:opacity-50"
    {...props}
  >
    <RadixSwitch.Thumb className="block size-4.5 translate-x-0.75 rounded-full bg-white shadow-sm transition-transform data-[state=checked]:translate-x-4.75" />
  </RadixSwitch.Root>
)

export const SearchInput = ({
  value,
  onChange,
  placeholder,
  className,
}: {
  value: string
  onChange: (value: string) => void
  placeholder: string
  className?: string
}) => {
  const [text, setText] = useState(value)
  const settled = useDebounced(text)
  const change = useRef(onChange)
  const last = useRef(value)
  useEffect(() => {
    change.current = onChange
  })
  useEffect(() => {
    if (settled === last.current) return
    last.current = settled
    change.current(settled)
  }, [settled])
  return (
    <div className={clsx("relative", className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
      <input
        type="search"
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className={clsx(box, "h-10 pl-9 text-sm")}
      />
    </div>
  )
}

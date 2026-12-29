"use client"

import clsx from "clsx"
import { Eye, EyeOff, Search } from "lucide-react"
import { Switch as RadixSwitch } from "radix-ui"
import { type ComponentProps, type ReactNode, useEffect, useId, useRef, useState } from "react"
import { useDebounced } from "@/lib/hooks"

const box =
  "w-full border-2 border-transparent bg-field text-ink transition-[border-color,background-color] duration-150 placeholder:text-faint focus:border-role focus:bg-white focus:outline-none aria-invalid:border-danger"
const round = "rounded-2xl px-4 text-base"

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
      <label htmlFor={id} className={hideLabel ? "sr-only" : "mb-2 block text-[15px] font-medium"}>
        {label}
      </label>
      {children({ id, "aria-invalid": error ? true : undefined, "aria-describedby": note ? `${id}-note` : undefined })}
      {note && (
        <p id={`${id}-note`} className={clsx("mt-2 text-sm", error ? "text-danger" : "text-muted")}>
          {note}
        </p>
      )}
    </div>
  )
}

export const Input = ({ label, hint, error, hideLabel, className, ...props }: ComponentProps<"input"> & Labelled) => (
  <Field {...{ label, hint, error, hideLabel }}>
    {(field) => <input {...field} {...props} className={clsx(box, round, "h-13", className)} />}
  </Field>
)

export const PasswordInput = ({ label, hint, error, ...props }: ComponentProps<"input"> & Labelled) => {
  const [shown, setShown] = useState(false)
  const Icon = shown ? EyeOff : Eye
  return (
    <Field {...{ label, hint, error }}>
      {(field) => (
        <div className="relative">
          <input {...field} {...props} type={shown ? "text" : "password"} className={clsx(box, round, "h-13 pr-13")} />
          <button
            type="button"
            onClick={() => setShown(!shown)}
            aria-label={shown ? "Hide password" : "Show password"}
            className="absolute inset-y-0 right-0 grid w-13 place-items-center rounded-2xl text-muted hover:text-ink"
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
    {(field) => <textarea rows={4} {...field} {...props} className={clsx(box, round, "resize-y py-3 leading-relaxed", className)} />}
  </Field>
)

const arrow =
  "cursor-pointer appearance-none bg-[url('data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20viewBox=%220%200%2016%2016%22%20fill=%22none%22%20stroke=%22%23566066%22%20stroke-width=%221.75%22%20stroke-linecap=%22round%22%3E%3Cpath%20d=%22M4%206l4%204%204-4%22/%3E%3C/svg%3E')] bg-[length:16px] bg-[right_0.9rem_center] bg-no-repeat"

export const Select = ({ label, hint, error, hideLabel, className, children, ...props }: ComponentProps<"select"> & Labelled) => (
  <Field {...{ label, hint, error, hideLabel }}>
    {(field) => (
      <select {...field} {...props} className={clsx(box, round, arrow, "h-13 pr-10", className)}>
        {children}
      </select>
    )}
  </Field>
)

/** A small choice in a toolbar. It wears the role's color while it narrows something down. */
export const Filter = ({ label, value, className, children, ...props }: ComponentProps<"select"> & { label: string }) => (
  <select
    aria-label={label}
    value={value}
    className={clsx(
      arrow,
      "h-11 max-w-48 shrink-0 truncate rounded-full pl-4.5 pr-9 text-[15px] font-medium transition-colors",
      value ? "bg-role-soft text-role-deep" : "bg-field hover:bg-press",
      className
    )}
    {...props}
  >
    {children}
  </select>
)

/** Pills to tick, for picking several people or things. */
export const Picks = <T extends { id: string }>({
  label,
  hint,
  options,
  value,
  onChange,
  children,
  empty,
}: {
  label: string
  hint?: string
  options?: T[]
  value: string[]
  onChange: (value: string[]) => void
  children: (option: T) => ReactNode
  empty?: string
}) => (
  <fieldset>
    <legend className="mb-2 text-[15px] font-medium">{label}</legend>
    <div className="flex flex-wrap gap-2">
      {options?.map((option) => (
        <label
          key={option.id}
          className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-full bg-field py-1.5 pl-1.5 pr-5 font-medium transition-colors hover:bg-press has-checked:bg-role has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-role"
        >
          <input
            type="checkbox"
            className="sr-only"
            checked={value.includes(option.id)}
            onChange={() => onChange(value.includes(option.id) ? value.filter((id) => id !== option.id) : [...value, option.id])}
          />
          {children(option)}
        </label>
      ))}
      {options?.length === 0 && <p className="text-[15px] text-muted">{empty}</p>}
    </div>
    {hint && <p className="mt-2 text-sm text-muted">{hint}</p>}
  </fieldset>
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
    <div className="flex items-center justify-between gap-6">
      <label htmlFor={id}>
        <span className="block font-medium">{label}</span>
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
    className="relative h-7.5 w-12.5 shrink-0 rounded-full bg-[#c9d0d3] transition-colors duration-200 data-[state=checked]:bg-role disabled:opacity-50"
    {...props}
  >
    <RadixSwitch.Thumb className="block size-6 translate-x-0.75 rounded-full bg-white shadow-lift transition-transform duration-200 data-[state=checked]:translate-x-5.75" />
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
      <Search className="pointer-events-none absolute left-4 top-1/2 size-4.5 -translate-y-1/2 text-muted" aria-hidden />
      <input
        type="search"
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className={clsx(box, "h-11 rounded-full pl-11 pr-4 text-[15px]")}
      />
    </div>
  )
}

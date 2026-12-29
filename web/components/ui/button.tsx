import clsx from "clsx"
import { LoaderCircle } from "lucide-react"
import Link from "next/link"
import type { ComponentProps } from "react"

const base =
  "inline-flex shrink-0 select-none items-center justify-center gap-2 whitespace-nowrap rounded-full font-semibold transition-[background-color,color,scale] duration-150 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45"

const looks = {
  primary: "bg-role text-white hover:bg-role-deep",
  plain: "bg-field text-ink hover:bg-press",
  quiet: "text-ink hover:bg-hover",
  danger: "bg-danger text-white hover:bg-[#8f1b23]",
  dark: "bg-ink text-white hover:bg-[#2b3237]",
  white: "bg-white text-role-deep hover:bg-white/88 focus-visible:outline-white",
}
const sizes = { sm: "h-9 px-4 text-sm", md: "h-11 px-5 text-[15px]", lg: "h-14 px-7 text-[17px]", icon: "size-10" }

type Look = { look?: keyof typeof looks; size?: keyof typeof sizes; className?: string }

export const buttonStyle = ({ look = "primary", size = "md", className }: Look = {}) =>
  clsx(base, looks[look], sizes[size], className)

export const Button = ({
  look,
  size,
  className,
  busy,
  children,
  type = "button",
  disabled,
  ...props
}: ComponentProps<"button"> & Look & { busy?: boolean }) => (
  <button type={type} disabled={disabled || busy} className={buttonStyle({ look, size, className })} {...props}>
    {busy && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
    {children}
  </button>
)

export const LinkButton = ({ look, size, className, ...props }: ComponentProps<typeof Link> & Look) => (
  <Link className={buttonStyle({ look, size, className })} {...props} />
)

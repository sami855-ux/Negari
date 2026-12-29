import clsx from "clsx"
import { LoaderCircle } from "lucide-react"
import Link from "next/link"
import type { ComponentProps } from "react"

const base =
  "inline-flex shrink-0 select-none items-center justify-center gap-2 rounded-lg font-medium transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-55"

const looks = {
  primary: "bg-role text-white hover:bg-role-deep",
  plain: "border border-line bg-card text-ink hover:border-[#c9d0d4] hover:bg-wash",
  quiet: "text-ink hover:bg-wash",
  danger: "bg-danger text-white hover:bg-[#8f1b23]",
  dark: "bg-ink text-white hover:bg-[#2b3237]",
}
const sizes = { sm: "h-9 px-3 text-sm", md: "h-10 px-4 text-sm", lg: "h-12 px-6 text-[15px]", icon: "size-9" }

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

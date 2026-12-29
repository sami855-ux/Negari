import { z } from "zod"
import { toPhone } from "../../lib/phone.js"

const address = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address"))

export const phone = z.string().transform((value, context) => {
  const number = toPhone(value)
  if (number) return number
  context.addIssue({ code: "custom", message: "Enter a valid phone number" })
  return z.NEVER
})

/** An email address or a phone number. Both work everywhere a person says who they are. */
export const contact = z
  .string("Enter your email or phone number")
  .trim()
  .min(1, "Enter your email or phone number")
  .transform((value, context) => {
    const result = (value.includes("@") || /[a-z]/i.test(value) ? address : phone).safeParse(value)
    if (result.success) return result.data
    context.addIssue({ code: "custom", message: result.error.issues[0].message })
    return z.NEVER
  })
export const password = z
  .string()
  .min(8, "Use at least 8 characters")
  .max(72, "Use at most 72 characters")
export const username = z.string().trim().min(2, "Enter your name").max(60, "That name is too long")
export const locale = z.enum(["en", "am"])
export const code = z.string().trim().regex(/^\d{6}$/, "Enter the 6 digit code")

export const register = z.object({ username, contact, password, locale: locale.default("en") })
export const login = z.object({ contact, password: z.string().min(1, "Enter your password") })
export const verify = z.object({ contact, code })
export const contactOnly = z.object({ contact })
export const reset = z.union([
  z.object({ token: z.string().length(64, "This link is not complete"), password }),
  z.object({ contact, code, password }),
])
export const google = z.object({ credential: z.string().min(20) })
export const telegram = z
  .object({ id: z.coerce.string(), hash: z.string(), auth_date: z.coerce.string() })
  .catchall(z.coerce.string())

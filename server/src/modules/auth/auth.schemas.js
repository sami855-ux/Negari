import { z } from "zod"

export const email = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address"))
export const password = z
  .string()
  .min(8, "Use at least 8 characters")
  .max(72, "Use at most 72 characters")
export const username = z.string().trim().min(2, "Enter your name").max(60, "That name is too long")
export const locale = z.enum(["en", "am"])

export const register = z.object({ username, email, password, locale: locale.default("en") })
export const login = z.object({ email, password: z.string().min(1, "Enter your password") })
export const verify = z.object({ email, code: z.string().regex(/^\d{6}$/, "Enter the 6 digit code") })
export const emailOnly = z.object({ email })
export const reset = z.object({ token: z.string().length(64, "This link is not complete"), password })
export const google = z.object({ credential: z.string().min(20) })
export const telegram = z
  .object({ id: z.coerce.string(), hash: z.string(), auth_date: z.coerce.string() })
  .catchall(z.coerce.string())

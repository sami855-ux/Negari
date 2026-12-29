import "server-only"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { cache } from "react"
import type { Me, Role } from "./types"

const API = process.env.API_URL ?? "http://localhost:5000"

export const getMe = cache(async (): Promise<Me | null> => {
  const token = (await cookies()).get("token")?.value
  if (!token) return null
  const response = await fetch(`${API}/api/auth/me`, { headers: { cookie: `token=${token}` }, cache: "no-store" })
  if (response.status === 401) return null
  if (!response.ok) throw new Error("The API could not be reached")
  return (await response.json()).data
})

export const requireMe = async ({ roles, permission }: { roles?: Role[]; permission?: string } = {}) => {
  const me = await getMe()
  if (!me) redirect("/login?expired=1")
  if ((roles && !roles.includes(me.role)) || (permission && !me.permissions[permission])) redirect("/dashboard")
  return me
}

export const getPublic = async <T>(path: string): Promise<T | null> => {
  try {
    const response = await fetch(`${API}/api/public${path}`, { next: { revalidate: 60 }, signal: AbortSignal.timeout(4000) })
    return response.ok ? (await response.json()).data : null
  } catch {
    return null
  }
}

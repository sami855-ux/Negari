import { onlineManager } from "@tanstack/react-query"
import type { PageMeta } from "./types"

export const API_URL = (process.env.EXPO_PUBLIC_API_URL || "https://negari.onrender.com").replace(/\/$/, "")
const ANSWER_TIME = 60_000
const UPLOAD_TIME = 300_000

export class ApiError extends Error {
  status: number
  code: string
  fields: Record<string, string>

  constructor(status: number, code: string, message = code, fields: Record<string, string> = {}) {
    super(message)
    this.status = status
    this.code = code
    this.fields = fields
  }
}

let token: string | null = null
let onExpired = () => {}
export const getToken = () => token
export const setToken = (value: string | null) => {
  token = value
}
export const whenExpired = (run: () => void) => {
  onExpired = run
}

/** An answer from the server is the best proof of a connection, whatever the phone thinks. */
export const markOnline = () => onlineManager.setOnline(true)

type Options = { method?: string; body?: unknown; signal?: AbortSignal; key?: string }

export const request = async <T, M = PageMeta>(path: string, { method, body, signal, key }: Options = {}) => {
  const isForm = body instanceof FormData
  const abort = new AbortController()
  const stop = () => abort.abort()
  const timer = setTimeout(stop, isForm ? UPLOAD_TIME : ANSWER_TIME)
  signal?.addEventListener("abort", stop)
  let response: Response
  let text: string
  try {
    response = await fetch(`${API_URL}/api${path}`, {
      method: method ?? (body === undefined ? "GET" : "POST"),
      headers: {
        "x-negari-client": "mobile",
        ...(token && { authorization: `Bearer ${token}` }),
        ...(key && { "idempotency-key": key }),
        ...(body !== undefined && !isForm && { "content-type": "application/json" }),
      },
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
      signal: abort.signal,
      credentials: "omit",
    })
    text = response.status === 204 ? "" : await response.text()
    markOnline()
  } catch (error) {
    if (signal?.aborted) throw error
    throw new ApiError(0, "OFFLINE")
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener("abort", stop)
  }
  const result = readJson(text)
  if (!response.ok) {
    const { code = "FAILED", message, fields } = result?.error ?? {}
    if (response.status === 401 && token && code === "UNAUTHORIZED") onExpired()
    throw new ApiError(response.status, code, message, fields)
  }
  return (result ?? {}) as { data: T; meta: M }
}

const readJson = (text: string) => {
  try {
    return text ? JSON.parse(text) : null
  } catch {
    return null
  }
}

export const api = async <T>(path: string, options?: Options) => (await request<T>(path, options)).data

export const query = (values: Record<string, string | number | boolean | null | undefined>) => {
  const parts = Object.entries(values)
    .filter(([, value]) => value !== undefined && value !== null && value !== "" && value !== false)
    .map(([key, value]) => `${key}=${encodeURIComponent(String(value))}`)
  return parts.length ? `?${parts.join("&")}` : ""
}

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public fields: Record<string, string> = {}
  ) {
    super(message)
  }
}

type Options = { method?: string; body?: unknown; signal?: AbortSignal }

export const request = async <T, M = undefined>(path: string, { method, body, signal }: Options = {}) => {
  const isForm = body instanceof FormData
  let response: Response
  try {
    response = await fetch(`/api${path}`, {
      method: method ?? (body === undefined ? "GET" : "POST"),
      headers: body !== undefined && !isForm ? { "content-type": "application/json" } : undefined,
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
      signal,
    })
  } catch (error) {
    if (signal?.aborted) throw error
    throw new ApiError(0, "OFFLINE", "Negari can't be reached. Check your connection and try again.")
  }
  if (response.status === 204) return { data: undefined as T, meta: undefined as M }
  const result = await response.json().catch(() => null)
  if (!response.ok) {
    const { code = "FAILED", message = "Something went wrong. Try again in a moment.", fields } = result?.error ?? {}
    throw new ApiError(response.status, code, message, fields)
  }
  return result as { data: T; meta: M }
}

export const api = async <T>(path: string, options?: Options) => (await request<T>(path, options)).data

export const query = (values: Record<string, string | number | boolean | null | undefined>) => {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined && value !== null && value !== "" && value !== false) search.set(key, String(value))
  }
  const text = search.toString()
  return text ? `?${text}` : ""
}

export const toForm = (values: Record<string, unknown>, files: Record<string, File[]> = {}) => {
  const form = new FormData()
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined && value !== null && value !== "") form.append(key, String(value))
  }
  for (const [key, list] of Object.entries(files)) list.forEach((file) => form.append(key, file))
  return form
}

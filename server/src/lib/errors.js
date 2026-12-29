export class HttpError extends Error {
  constructor(status, code, message, extra) {
    super(message)
    this.status = status
    this.code = code
    this.extra = extra
  }
}

export const badRequest = (message, code = "BAD_REQUEST", extra) => new HttpError(400, code, message, extra)
export const unauthorized = (message = "Sign in to continue", code = "UNAUTHORIZED") => new HttpError(401, code, message)
export const forbidden = (message = "You don't have access to this", code = "FORBIDDEN", extra) =>
  new HttpError(403, code, message, extra)
export const notFound = (what = "That") => new HttpError(404, "NOT_FOUND", `${what} could not be found`)
export const conflict = (message, code = "CONFLICT", extra) => new HttpError(409, code, message, extra)
export const unavailable = (message) => new HttpError(503, "NOT_CONFIGURED", message)

import { Prisma } from "@prisma/client"
import multer from "multer"
import { HttpError, notFound } from "../lib/errors.js"
import logger from "../lib/logger.js"

const UPLOAD_MESSAGES = {
  LIMIT_FILE_SIZE: "That file is too large.",
  LIMIT_FILE_COUNT: "That is too many files.",
  LIMIT_UNEXPECTED_FILE: "That is too many files.",
}

const translate = (error) => {
  if (error instanceof HttpError) return error
  if (error instanceof multer.MulterError) {
    return new HttpError(413, "BAD_UPLOAD", UPLOAD_MESSAGES[error.code] ?? "The upload could not be read.")
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2025") return notFound()
    if (error.code === "P2002") return new HttpError(409, "CONFLICT", "That already exists.")
    if (error.code === "P2003") return new HttpError(409, "IN_USE", "That is still in use.")
  }
  if (error.type === "entity.parse.failed") return new HttpError(400, "BAD_JSON", "The request could not be read.")
  if (error.type === "entity.too.large") return new HttpError(413, "TOO_LARGE", "The request is too large.")
  return null
}

export const unknownRoute = () => {
  throw notFound("This page")
}

export const errorHandler = (error, req, res, _next) => {
  const known = translate(error)
  if (!known) (req.log ?? logger).error({ err: error }, "Unexpected error")
  const { status, code, message, extra } = known ?? {
    status: 500,
    code: "SERVER_ERROR",
    message: "Something went wrong on our side. Try again in a moment.",
  }
  res.status(status).json({ error: { code, message, ...extra } })
}

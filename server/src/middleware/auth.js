import env from "../config/env.js"
import { forbidden, unauthorized } from "../lib/errors.js"
import prisma from "../lib/prisma.js"
import { readToken } from "../lib/tokens.js"
import { permissionsFor } from "../services/permissions.js"

const SAFE = new Set(["GET", "HEAD", "OPTIONS"])

export const sessionUser = {
  id: true,
  username: true,
  email: true,
  phone: true,
  role: true,
  regionId: true,
  teamId: true,
  profilePicture: true,
  isVerified: true,
  isActive: true,
  locale: true,
  tokenVersion: true,
  createdAt: true,
  awayFrom: true,
  awayUntil: true,
  deputyId: true,
  standsInFor: { select: { id: true, username: true, awayFrom: true, awayUntil: true } },
}

const authenticate = async (req) => {
  const bearer = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1]
  const token = bearer ?? req.cookies?.token
  const payload = token && readToken(token)
  if (!payload) return null

  // A browser sends the cookie by itself, so a change must also come from one of our own pages.
  if (!bearer && !SAFE.has(req.method) && req.headers.origin && !env.origins.includes(req.headers.origin)) {
    throw forbidden("This request came from another site", "BAD_ORIGIN")
  }

  const user = await prisma.user.findUnique({ where: { id: payload.sub }, select: sessionUser })
  if (!user?.isActive || user.tokenVersion !== payload.v) return null
  return user
}

export const requireUser = async (req, _res, next) => {
  req.user = await authenticate(req)
  if (!req.user) throw unauthorized()
  req.can = await permissionsFor(req.user.role)
  next()
}

export const requireRole =
  (...roles) =>
  (req, _res, next) => {
    if (!roles.includes(req.user.role)) throw forbidden()
    next()
  }

export const requirePermission = (name) => (req, _res, next) => {
  if (!req.can[name]) throw forbidden("Your role doesn't allow this. An administrator can change it.", "MISSING_PERMISSION")
  next()
}

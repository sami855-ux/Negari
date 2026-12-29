import crypto from "node:crypto"
import jwt from "jsonwebtoken"
import env from "../config/env.js"

const WEEK = 7 * 24 * 60 * 60

export const sha256 = (value) => crypto.createHash("sha256").update(value).digest("hex")
export const randomToken = () => crypto.randomBytes(32).toString("hex")
export const randomCode = () => crypto.randomInt(0, 1_000_000).toString().padStart(6, "0")

export const signSession = (user) =>
  jwt.sign({ sub: user.id, v: user.tokenVersion, use: "session" }, env.JWT_SECRET, { expiresIn: WEEK })

export const signSocketTicket = (user) =>
  jwt.sign({ sub: user.id, v: user.tokenVersion, use: "socket" }, env.JWT_SECRET, { expiresIn: 60 })

export const readToken = (token, uses = ["session"]) => {
  try {
    const payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ["HS256"] })
    return uses.includes(payload.use) ? payload : null
  } catch {
    return null
  }
}

const cookieOptions = {
  httpOnly: true,
  secure: env.isProduction,
  sameSite: "lax",
  path: "/",
}

export const setSessionCookie = (res, token) => res.cookie("token", token, { ...cookieOptions, maxAge: WEEK * 1000 })
export const clearSessionCookie = (res) => res.clearCookie("token", cookieOptions)

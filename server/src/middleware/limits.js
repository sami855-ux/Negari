import { ipKeyGenerator, rateLimit } from "express-rate-limit"
import env from "../config/env.js"
import { readToken } from "../lib/tokens.js"

const limit = (minutes, max, { inTests = false, ...options } = {}) =>
  rateLimit({
    windowMs: minutes * 60_000,
    limit: max,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    skip: () => env.NODE_ENV === "test" && !inTests,
    message: { error: { code: "TOO_MANY_REQUESTS", message: "Too many tries. Wait a few minutes and try again." } },
    ...options,
  })

const ip = (req) => ipKeyGenerator(req.ip)
const contact = (req) => String(req.body?.contact ?? "").replace(/\s/g, "").toLowerCase()

// Many people share one address behind a proxy or a mobile network, so limits follow the account where they can.
const account = (req) => {
  const token = req.headers.authorization?.slice(7) ?? req.cookies?.token
  return (token && readToken(token)?.sub) || ip(req)
}

export const apiLimit = limit(1, 300, { keyGenerator: account })
export const loginLimit = limit(15, 8, {
  inTests: true,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => `${contact(req)}|${ip(req)}`,
})
export const codeLimit = limit(15, 10, { keyGenerator: (req) => `${contact(req)}|${ip(req)}` })
const newCodeLimit = limit(60, 5, { keyGenerator: contact })
// Text messages cost money, so one address can't ask for them for many different numbers.
const smsLimit = limit(60, 20, { keyGenerator: ip, skip: (req) => env.NODE_ENV === "test" || contact(req).includes("@") })
export const sendCodeLimit = [newCodeLimit, smsLimit]
export const createLimit = limit(60, 30, { keyGenerator: (req) => req.user.id })
export const writeLimit = limit(5, 100, { keyGenerator: (req) => req.user.id })
export const botLimit = limit(1, 600, { keyGenerator: ip })
export const partnerLimit = limit(5, 100, { keyGenerator: ip })

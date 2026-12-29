import { Router } from "express"
import { created, done, send } from "../../lib/http.js"
import prisma from "../../lib/prisma.js"
import { clearSessionCookie, setSessionCookie, signSession, signSocketTicket } from "../../lib/tokens.js"
import { requireUser } from "../../middleware/auth.js"
import { codeLimit, emailLimit, loginLimit } from "../../middleware/limits.js"
import { validate } from "../../middleware/validate.js"
import * as schemas from "./auth.schemas.js"
import * as auth from "./auth.service.js"
import { permissionsFor } from "../../services/permissions.js"

const router = Router()

export const presentMe = async (user) => ({
  id: user.id,
  username: user.username,
  email: user.email,
  role: user.role,
  profilePicture: user.profilePicture,
  locale: user.locale,
  createdAt: user.createdAt,
  region: user.regionId
    ? await prisma.region.findUnique({ where: { id: user.regionId }, select: { id: true, name: true, polygon: true } })
    : null,
  permissions: await permissionsFor(user.role),
})

// The phone app keeps its own token. Browsers only ever get the cookie, which scripts can't read.
const startSession = async (req, res, user) => {
  const token = signSession(user)
  const data = { user: await presentMe(user) }
  if (req.get("x-negari-client") === "mobile") data.token = token
  else setSessionCookie(res, token)
  send(res, data)
}

router.post("/register", emailLimit, validate({ body: schemas.register }), async (req, res) => {
  created(res, await auth.register(req.input.body))
})

router.post("/verify", codeLimit, validate({ body: schemas.verify }), async (req, res) => {
  await startSession(req, res, await auth.verifyEmail(req.input.body))
})

router.post("/verify/resend", emailLimit, validate({ body: schemas.emailOnly }), async (req, res) => {
  await auth.resendCode(req.input.body)
  done(res)
})

router.post("/login", loginLimit, validate({ body: schemas.login }), async (req, res) => {
  await startSession(req, res, await auth.login(req.input.body))
})

router.post("/google", validate({ body: schemas.google }), async (req, res) => {
  await startSession(req, res, await auth.loginWithGoogle(req.input.body))
})

router.post("/telegram", validate({ body: schemas.telegram }), async (req, res) => {
  await startSession(req, res, await auth.loginWithTelegram(req.input.body))
})

router.post("/forgot-password", emailLimit, validate({ body: schemas.emailOnly }), async (req, res) => {
  await auth.requestPasswordReset(req.input.body)
  done(res)
})

router.post("/reset-password", codeLimit, validate({ body: schemas.reset }), async (req, res) => {
  await auth.resetPassword(req.input.body)
  done(res)
})

router.post("/logout", (_req, res) => {
  clearSessionCookie(res)
  done(res)
})

router.get("/me", requireUser, async (req, res) => send(res, await presentMe(req.user)))

router.get("/socket-ticket", requireUser, (req, res) => send(res, { ticket: signSocketTicket(req.user) }))

export default router

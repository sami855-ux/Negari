import { Router } from "express"
import { created, done, send } from "../../lib/http.js"
import prisma from "../../lib/prisma.js"
import { clearSessionCookie, setSessionCookie, signSession, signSocketTicket } from "../../lib/tokens.js"
import { requireUser, sessionUser } from "../../middleware/auth.js"
import { codeLimit, loginLimit, sendCodeLimit } from "../../middleware/limits.js"
import { validate } from "../../middleware/validate.js"
import * as schemas from "./auth.schemas.js"
import * as auth from "./auth.service.js"
import { isAway } from "../../services/people.js"
import { permissionsFor } from "../../services/permissions.js"

const router = Router()

export const presentMe = async ({ id }) => {
  const { region, team, deputy, standsInFor, ...user } = await prisma.user.findUnique({
    where: { id },
    select: {
      ...sessionUser,
      password: true,
      region: { select: { id: true, name: true, polygon: true } },
      team: { select: { id: true, name: true } },
      deputy: { select: { id: true, username: true, profilePicture: true } },
    },
  })
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    phone: user.phone,
    hasPassword: Boolean(user.password),
    role: user.role,
    profilePicture: user.profilePicture,
    locale: user.locale,
    createdAt: user.createdAt,
    region,
    team,
    away: user.awayFrom && !(user.awayUntil < new Date() && user.awayUntil) ? { from: user.awayFrom, until: user.awayUntil, isNow: isAway(user), deputy } : null,
    standsInFor: standsInFor.filter((colleague) => isAway(colleague)).map(({ id, username, awayUntil }) => ({ id, username, until: awayUntil })),
    permissions: await permissionsFor(user.role),
  }
}

// The phone app keeps its own token. Browsers only ever get the cookie, which scripts can't read.
const startSession = async (req, res, user) => {
  const token = signSession(user)
  const data = { user: await presentMe(user) }
  if (req.get("x-negari-client") === "mobile") data.token = token
  else setSessionCookie(res, token)
  send(res, data)
}

router.post("/register", sendCodeLimit, validate({ body: schemas.register }), async (req, res) => {
  created(res, await auth.register(req.input.body))
})

router.post("/verify", codeLimit, validate({ body: schemas.verify }), async (req, res) => {
  await startSession(req, res, await auth.verifyContact(req.input.body))
})

router.post("/verify/resend", sendCodeLimit, validate({ body: schemas.contactOnly }), async (req, res) => {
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

router.post("/forgot-password", sendCodeLimit, validate({ body: schemas.contactOnly }), async (req, res) => {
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

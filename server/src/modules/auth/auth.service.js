import crypto from "node:crypto"
import bcrypt from "bcrypt"
import { OAuth2Client } from "google-auth-library"
import env from "../../config/env.js"
import { badRequest, conflict, forbidden, unauthorized, unavailable } from "../../lib/errors.js"
import prisma from "../../lib/prisma.js"
import { randomCode, randomToken, sha256 } from "../../lib/tokens.js"
import { signOutEverywhere } from "../../realtime/socket.js"
import { record } from "../../services/activity.js"
import { sendPasswordReset, sendVerificationCode } from "../../services/mailer.js"

const CODE_MINUTES = 10
const CODE_TRIES = 5
const RESET_MINUTES = 15
const unusedHash = bcrypt.hashSync(crypto.randomUUID(), 10)
const google = new OAuth2Client()

export const hashPassword = (password) => bcrypt.hash(password, 10)

const minutesFromNow = (minutes) => new Date(Date.now() + minutes * 60_000)

export const sendCode = async (user) => {
  const code = randomCode()
  await prisma.$transaction([
    prisma.oTPVerification.deleteMany({ where: { email: user.email } }),
    prisma.oTPVerification.create({
      data: { email: user.email, otp: sha256(`${user.email}:${code}`), expiresAt: minutesFromNow(CODE_MINUTES) },
    }),
  ])
  await sendVerificationCode(user, code)
}

export const register = async ({ username, email, password, locale }) => {
  const existing = await prisma.user.findUnique({ where: { email } })
  if (existing?.isVerified) throw conflict("An account with this email already exists. Sign in instead.", "EMAIL_TAKEN")
  const data = { username, email, locale, password: await hashPassword(password) }
  const user = existing
    ? await prisma.user.update({ where: { id: existing.id }, data })
    : await prisma.user.create({ data })
  await sendCode(user)
  return { email }
}

export const verifyEmail = async ({ email, code }) => {
  const record = await prisma.oTPVerification.findFirst({ where: { email }, orderBy: { createdAt: "desc" } })
  if (!record || record.expiresAt < new Date() || record.attempts >= CODE_TRIES) {
    throw badRequest("This code has expired. Ask for a new one.", "CODE_EXPIRED")
  }
  if (record.otp !== sha256(`${email}:${code}`)) {
    await prisma.oTPVerification.update({ where: { id: record.id }, data: { attempts: { increment: 1 } } })
    throw badRequest("That code is not right. Check the email and try again.", "CODE_WRONG")
  }
  const [user] = await prisma.$transaction([
    prisma.user.update({ where: { email }, data: { isVerified: true } }),
    prisma.oTPVerification.deleteMany({ where: { email } }),
  ])
  return user
}

export const resendCode = async ({ email }) => {
  const user = await prisma.user.findUnique({ where: { email } })
  if (user && !user.isVerified && user.isActive) await sendCode(user)
}

const checkActive = (user) => {
  if (!user.isActive) throw forbidden("This account is paused. Contact an administrator.", "ACCOUNT_PAUSED")
  return user
}

export const login = async ({ email, password }) => {
  const user = await prisma.user.findUnique({ where: { email } })
  const matches = await bcrypt.compare(password, user?.password ?? unusedHash)
  if (!user?.password || !matches) throw unauthorized("The email or password is not right", "BAD_CREDENTIALS")
  checkActive(user)
  if (!user.isVerified) {
    await sendCode(user)
    throw forbidden("Confirm your email first. We sent you a new code.", "EMAIL_NOT_VERIFIED", { email })
  }
  await record(user, "LOGIN", { type: "USER", id: user.id, label: user.username }, "Signed in")
  return user
}

export const loginWithGoogle = async ({ credential }) => {
  if (!env.has.google) throw unavailable("Google sign in is not set up")
  let profile
  try {
    const ticket = await google.verifyIdToken({ idToken: credential, audience: env.googleClientIds })
    profile = ticket.getPayload()
  } catch {
    throw unauthorized("Google could not confirm this sign in. Try again.", "BAD_CREDENTIALS")
  }
  if (!profile.email_verified) throw forbidden("Confirm your email with Google first")

  const known = await prisma.user.findUnique({ where: { googleId: profile.sub } })
  if (known) return checkActive(known)
  const email = profile.email.toLowerCase()
  const sameEmail = await prisma.user.findUnique({ where: { email } })
  if (sameEmail) {
    checkActive(sameEmail)
    return prisma.user.update({
      where: { id: sameEmail.id },
      data: {
        googleId: profile.sub,
        isVerified: true,
        // A password set before anyone proved they own this email is not trusted.
        ...(!sameEmail.isVerified && { password: null }),
        profilePicture: sameEmail.profilePicture ?? profile.picture,
      },
    })
  }
  return prisma.user.create({
    data: { googleId: profile.sub, email, username: profile.name ?? email.split("@")[0], profilePicture: profile.picture, isVerified: true },
  })
}

const isFromTelegram = ({ hash, ...fields }) => {
  const secret = crypto.createHash("sha256").update(env.TELEGRAM_BOT_TOKEN).digest()
  const text = Object.keys(fields)
    .sort()
    .map((key) => `${key}=${fields[key]}`)
    .join("\n")
  const expected = crypto.createHmac("sha256", secret).update(text).digest()
  const given = Buffer.from(hash, "hex")
  return given.length === expected.length && crypto.timingSafeEqual(given, expected)
}

export const loginWithTelegram = async (fields) => {
  if (!env.has.telegram) throw unavailable("Telegram sign in is not set up")
  const age = Date.now() / 1000 - Number(fields.auth_date)
  if (!isFromTelegram(fields) || !(age < 86_400)) {
    throw unauthorized("Telegram could not confirm this sign in. Try again.", "BAD_CREDENTIALS")
  }
  const user = await prisma.user.upsert({
    where: { telegramId: fields.id },
    update: {},
    create: {
      telegramId: fields.id,
      username: [fields.first_name, fields.last_name].filter(Boolean).join(" ") || "Telegram user",
      profilePicture: fields.photo_url,
      isVerified: true,
    },
  })
  return checkActive(user)
}

export const createPasswordLink = async (userId, minutes = RESET_MINUTES) => {
  const token = randomToken()
  await prisma.user.update({
    where: { id: userId },
    data: { resetPasswordToken: sha256(token), resetPasswordExpire: minutesFromNow(minutes) },
  })
  return token
}

export const requestPasswordReset = async ({ email }) => {
  const user = await prisma.user.findUnique({ where: { email } })
  if (user?.isActive) await sendPasswordReset(user, await createPasswordLink(user.id))
}

export const resetPassword = async ({ token, password }) => {
  const user = await prisma.user.findFirst({
    where: { resetPasswordToken: sha256(token), resetPasswordExpire: { gt: new Date() } },
  })
  if (!user) throw badRequest("This link has expired. Ask for a new one.", "LINK_EXPIRED")
  await prisma.user.update({
    where: { id: user.id },
    data: {
      password: await hashPassword(password),
      isVerified: true,
      resetPasswordToken: null,
      resetPasswordExpire: null,
      tokenVersion: { increment: 1 },
    },
  })
  signOutEverywhere(user.id)
}

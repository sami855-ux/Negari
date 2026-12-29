import crypto from "node:crypto"
import bcrypt from "bcrypt"
import { OAuth2Client } from "google-auth-library"
import env from "../../config/env.js"
import { badRequest, conflict, forbidden, unauthorized, unavailable } from "../../lib/errors.js"
import { byContact, isPhone } from "../../lib/phone.js"
import prisma from "../../lib/prisma.js"
import { randomCode, randomToken, sha256 } from "../../lib/tokens.js"
import { signOutEverywhere } from "../../realtime/socket.js"
import { record } from "../../services/activity.js"
import { sendPasswordReset, sendVerificationCode } from "../../services/mailer.js"
import { sendSms } from "../../services/sms.js"
import { inLanguage } from "../../services/texts.js"

const CODE_MINUTES = 10
const CODE_TRIES = 5
const RESET_MINUTES = 15
const unusedHash = bcrypt.hashSync(crypto.randomUUID(), 10)
const google = new OAuth2Client()

export const hashPassword = (password) => bcrypt.hash(password, 10)

const minutesFromNow = (minutes) => new Date(Date.now() + minutes * 60_000)

const CODE_SMS = {
  en: (code) => `Your Negari code is ${code}. It works for 10 minutes. Never share it with anyone.`,
  am: (code) => `የነጋሪ ኮድዎ ${code} ነው። ለ10 ደቂቃ ያገለግላል። ለማንም አይስጡ።`,
}

const hashCode = (address, purpose, code) => sha256(`${purpose}:${address}:${code}`)

/** Purpose keeps codes apart: one that confirms a sign up can't set a password. */
export const sendCode = async (user, address, purpose) => {
  if (isPhone(address) && !env.has.sms) throw unavailable("Phone numbers are not set up on this server yet. Use an email address.")
  const code = randomCode()
  await prisma.$transaction([
    prisma.oTPVerification.deleteMany({ where: { address } }),
    prisma.oTPVerification.create({ data: { address, otp: hashCode(address, purpose, code), expiresAt: minutesFromNow(CODE_MINUTES) } }),
  ])
  if (isPhone(address)) await sendSms(address, inLanguage(CODE_SMS, user.locale)(code))
  else await sendVerificationCode({ ...user, email: address }, code)
}

export const useCode = async (address, purpose, code) => {
  const record = await prisma.oTPVerification.findFirst({ where: { address }, orderBy: { createdAt: "desc" } })
  if (!record || record.expiresAt < new Date() || record.attempts >= CODE_TRIES) {
    throw badRequest("This code has expired. Ask for a new one.", "CODE_EXPIRED")
  }
  if (record.otp !== hashCode(address, purpose, code)) {
    await prisma.oTPVerification.update({ where: { id: record.id }, data: { attempts: { increment: 1 } } })
    throw badRequest("That code is not right. Look at the message and try again.", "CODE_WRONG")
  }
  await prisma.oTPVerification.deleteMany({ where: { address } })
}

export const register = async ({ username, contact, password, locale }) => {
  const existing = await prisma.user.findUnique({ where: byContact(contact) })
  if (existing?.isVerified) {
    throw conflict(`An account with this ${isPhone(contact) ? "phone number" : "email"} already exists. Sign in instead.`, "CONTACT_TAKEN")
  }
  const data = { username, ...byContact(contact), locale, password: await hashPassword(password) }
  const user = existing
    ? await prisma.user.update({ where: { id: existing.id }, data })
    : await prisma.user.create({ data })
  await sendCode(user, contact, "verify")
  return { contact }
}

export const verifyContact = async ({ contact, code }) => {
  await useCode(contact, "verify", code)
  return checkActive(await prisma.user.update({ where: byContact(contact), data: { isVerified: true } }))
}

export const resendCode = async ({ contact }) => {
  const user = await prisma.user.findUnique({ where: byContact(contact) })
  if (user && !user.isVerified && user.isActive) await sendCode(user, contact, "verify")
}

const checkActive = (user) => {
  if (!user.isActive) throw forbidden("This account is paused. Contact an administrator.", "ACCOUNT_PAUSED")
  return user
}

export const login = async ({ contact, password }) => {
  const user = await prisma.user.findUnique({ where: byContact(contact) })
  const matches = await bcrypt.compare(password, user?.password ?? unusedHash)
  if (!user?.password || !matches) throw unauthorized("These details are not right. Check them and try again.", "BAD_CREDENTIALS")
  checkActive(user)
  if (!user.isVerified) {
    await sendCode(user, contact, "verify")
    throw forbidden("Confirm that this is you first. We sent you a new code.", "NOT_VERIFIED", { contact })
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

export const requestPasswordReset = async ({ contact }) => {
  const user = await prisma.user.findUnique({ where: byContact(contact) })
  if (!user?.isActive) return
  if (isPhone(contact)) await sendCode(user, contact, "reset")
  else await sendPasswordReset(user, await createPasswordLink(user.id))
}

const findForReset = async ({ token, contact, code }) => {
  if (contact) {
    await useCode(contact, "reset", code)
    return prisma.user.findUnique({ where: byContact(contact) })
  }
  return prisma.user.findFirst({ where: { resetPasswordToken: sha256(token), resetPasswordExpire: { gt: new Date() } } })
}

export const resetPassword = async ({ password, ...proof }) => {
  const user = await findForReset(proof)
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

export const requestContactChange = async (user, { contact }) => {
  const taken = await prisma.user.findUnique({ where: byContact(contact) })
  if (taken?.id === user.id) throw badRequest("You already use this one", "SAME_CONTACT")
  if (taken?.isVerified) throw conflict("Another account already uses this", "CONTACT_TAKEN")
  await sendCode(user, contact, `contact:${user.id}`)
}

/** Someone who sent reports by SMS and later adds that number to an account keeps those reports. */
export const changeContact = async (user, { contact, code }) => {
  await useCode(contact, `contact:${user.id}`, code)
  await prisma.$transaction(async (db) => {
    const shell = await db.user.findUnique({ where: byContact(contact) })
    if (shell?.isVerified) throw conflict("Another account already uses this", "CONTACT_TAKEN")
    if (shell) {
      await db.report.updateMany({ where: { reporterId: shell.id }, data: { reporterId: user.id } })
      await db.reportEvent.updateMany({ where: { actorId: shell.id }, data: { actorId: user.id } })
      await db.reportSupport.deleteMany({ where: { userId: shell.id } })
      await db.user.update({
        where: { id: shell.id },
        data: { username: "Former member", phone: null, email: null, password: null, isActive: false, deletedAt: new Date() },
      })
    }
    await db.user.update({ where: { id: user.id }, data: byContact(contact) })
  })
}

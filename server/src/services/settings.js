import { z } from "zod"
import prisma from "../lib/prisma.js"

const hours = z.number().int().min(1).max(2160)

export const settingsSchema = z.object({
  slaHours: z.object({ CRITICAL: hours, HIGH: hours, MEDIUM: hours, LOW: hours }),
  reopenDays: z.number().int().min(1).max(90),
  duplicateRadius: z.number().int().min(10).max(1000),
  allowAnonymous: z.boolean(),
  triageEnabled: z.boolean(),
  spamThreshold: z.number().min(0.5).max(1),
  passOnHours: z.number().int().min(1).max(720),
  alertMinutes: z.number().int().min(1).max(240),
  emergencyNumbers: z.array(z.object({ label: z.string().trim().min(2, "Name this number").max(40), number: z.string().trim().regex(/^[+\d][\d ]{1,18}$/, "Enter a phone number") })).max(6),
  proofRadius: z.number().int().min(20).max(5000),
  requireProofPlace: z.boolean(),
  budgetStart: z.object({ month: z.number().int().min(1).max(12), day: z.number().int().min(1).max(28) }),
})

const DEFAULTS = {
  slaHours: { CRITICAL: 24, HIGH: 72, MEDIUM: 168, LOW: 336 },
  reopenDays: 14,
  duplicateRadius: 100,
  allowAnonymous: true,
  triageEnabled: true,
  spamThreshold: 0.8,
  passOnHours: 24,
  alertMinutes: 10,
  emergencyNumbers: [],
  proofRadius: 200,
  requireProofPlace: false,
  budgetStart: { month: 7, day: 8 },
}

export const getSettings = async () => {
  const row = await prisma.systemSetting.findUnique({ where: { key: "general" } })
  return { ...DEFAULTS, ...row?.value }
}

export const saveSettings = async (changes) => {
  const value = { ...(await getSettings()), ...changes }
  await prisma.systemSetting.upsert({ where: { key: "general" }, create: { key: "general", value }, update: { value } })
  return value
}

import { z } from "zod"

const list = z
  .string()
  .default("")
  .transform((value) => value.split(",").map((item) => item.trim()).filter(Boolean))

const schema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().default(5000),
    DATABASE_URL: z.string().min(1),
    JWT_SECRET: z.string().min(1),
    FRONTEND_URL: z.url().default("http://localhost:3000"),
    PUBLIC_URL: z.url().optional(),
    CORS_ORIGINS: list,
    TRUST_PROXY: z.coerce.number().default(1),
    LOG_LEVEL: z.string().default("info"),
    GOOGLE_CLIENT_IDS: list,
    GOOGLE_CLIENT_ID: z.string().optional(),
    TELEGRAM_BOT_TOKEN: z.string().optional(),
    CLOUDINARY_CLOUD_NAME: z.string().optional(),
    CLOUDINARY_API_KEY: z.string().optional(),
    CLOUDINARY_API_SECRET: z.string().optional(),
    EMAIL_USER: z.string().optional(),
    EMAIL_PASS: z.string().optional(),
    SMTP_HOST: z.string().optional(),
    SMTP_PORT: z.coerce.number().default(465),
    OPENAI_API_KEY: z.string().optional(),
    OPENAI_BASE_URL: z.url().optional(),
    OPENAI_MODEL: z.string().optional(),
    OPENAI_TRANSCRIBE_MODEL: z.string().optional(),
    EXPO_ACCESS_TOKEN: z.string().optional(),
    TIME_ZONE: z.string().default("Africa/Addis_Ababa"),
    COUNTRY_CODE: z.string().regex(/^\d{1,3}$/).default("251"),
    AFROMESSAGE_TOKEN: z.string().optional(),
    AFROMESSAGE_IDENTIFIER_ID: z.string().optional(),
    AFRICASTALKING_USERNAME: z.string().optional(),
    AFRICASTALKING_API_KEY: z.string().optional(),
    TWILIO_ACCOUNT_SID: z.string().optional(),
    TWILIO_AUTH_TOKEN: z.string().optional(),
    SMS_API_URL: z.url().optional(),
    SMS_FROM: z.string().optional(),
    SMS_NUMBER: z.string().optional(),
    SMS_WEBHOOK_SECRET: z.string().min(16, "Use at least 16 random characters").optional(),
    TELEGRAM_API_URL: z.url().default("https://api.telegram.org"),
  })
  .refine((env) => env.NODE_ENV !== "production" || env.JWT_SECRET.length >= 32, {
    path: ["JWT_SECRET"],
    message: "Use at least 32 random characters in production",
  })

const parsed = schema.safeParse(
  Object.fromEntries(Object.entries(process.env).filter(([, value]) => value !== ""))
)

if (!parsed.success) {
  const lines = parsed.error.issues.map((issue) => `  ${issue.path.join(".")}: ${issue.message}`)
  throw new Error(`Check the server settings:\n${lines.join("\n")}`)
}

const env = parsed.data

const smsProvider =
  (env.AFROMESSAGE_TOKEN && "afromessage") ||
  (env.AFRICASTALKING_USERNAME && env.AFRICASTALKING_API_KEY && "africastalking") ||
  (env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN && env.SMS_FROM && "twilio") ||
  null

export default {
  ...env,
  isProduction: env.NODE_ENV === "production",
  origins: [...new Set([new URL(env.FRONTEND_URL).origin, ...env.CORS_ORIGINS])],
  googleClientIds: [...new Set([env.GOOGLE_CLIENT_ID, ...env.GOOGLE_CLIENT_IDS].filter(Boolean))],
  publicUrl: env.PUBLIC_URL ?? `http://localhost:${env.PORT}`,
  smsProvider,
  has: {
    cloudinary: Boolean(env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET),
    email: Boolean(env.EMAIL_USER && env.EMAIL_PASS),
    ai: Boolean(env.OPENAI_API_KEY && env.OPENAI_MODEL),
    voice: Boolean(env.OPENAI_API_KEY && env.OPENAI_TRANSCRIBE_MODEL),
    google: Boolean(env.GOOGLE_CLIENT_ID || env.GOOGLE_CLIENT_IDS.length),
    telegram: Boolean(env.TELEGRAM_BOT_TOKEN),
    // Without a provider, messages are only logged. That is enough while developing.
    sms: Boolean(smsProvider) || env.NODE_ENV !== "production",
  },
}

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

export default {
  ...env,
  isProduction: env.NODE_ENV === "production",
  origins: [...new Set([new URL(env.FRONTEND_URL).origin, ...env.CORS_ORIGINS])],
  googleClientIds: [...new Set([env.GOOGLE_CLIENT_ID, ...env.GOOGLE_CLIENT_IDS].filter(Boolean))],
  publicUrl: env.PUBLIC_URL ?? `http://localhost:${env.PORT}`,
  has: {
    cloudinary: Boolean(env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET),
    email: Boolean(env.EMAIL_USER && env.EMAIL_PASS),
    ai: Boolean(env.OPENAI_API_KEY && env.OPENAI_MODEL),
    voice: Boolean(env.OPENAI_API_KEY && env.OPENAI_TRANSCRIBE_MODEL),
    google: Boolean(env.GOOGLE_CLIENT_ID || env.GOOGLE_CLIENT_IDS.length),
    telegram: Boolean(env.TELEGRAM_BOT_TOKEN),
  },
}

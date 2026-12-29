import cookieParser from "cookie-parser"
import cors from "cors"
import express from "express"
import helmet from "helmet"
import { pinoHttp } from "pino-http"
import env from "./config/env.js"
import logger from "./lib/logger.js"
import prisma from "./lib/prisma.js"
import { UPLOAD_DIR } from "./lib/storage.js"
import { errorHandler, unknownRoute } from "./middleware/error-handler.js"
import { apiLimit } from "./middleware/limits.js"
import activity from "./modules/activity/activity.routes.js"
import auth from "./modules/auth/auth.routes.js"
import bots from "./modules/bots/bots.routes.js"
import categories from "./modules/categories/categories.routes.js"
import feedback from "./modules/feedback/feedback.routes.js"
import me from "./modules/me/me.routes.js"
import messages from "./modules/messages/messages.routes.js"
import notifications from "./modules/notifications/notifications.routes.js"
import partner from "./modules/partner/partner.routes.js"
import plans from "./modules/plans/plans.routes.js"
import policies from "./modules/policies/policies.routes.js"
import publicRoutes from "./modules/public/public.routes.js"
import regions from "./modules/regions/regions.routes.js"
import reports from "./modules/reports/reports.routes.js"
import settings from "./modules/settings/settings.routes.js"
import shifts from "./modules/shifts/shifts.routes.js"
import stats from "./modules/stats/stats.routes.js"
import system from "./modules/system/system.routes.js"
import teams from "./modules/teams/teams.routes.js"
import users from "./modules/users/users.routes.js"

const app = express()

app.set("trust proxy", env.TRUST_PROXY)
app.disable("x-powered-by")
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }))
app.use(cors({ origin: env.origins, credentials: true }))
app.use(pinoHttp({ logger, autoLogging: { ignore: (req) => req.url.startsWith("/api/health") } }))
if (!env.has.cloudinary) app.use("/uploads", express.static(UPLOAD_DIR, { maxAge: "7d", index: false }))

app.get("/api/health", async (_req, res) => {
  await prisma.$queryRaw`SELECT 1`
  res.json({ data: { status: "ok" } })
})

app.use(express.json({ limit: "200kb" }), cookieParser(), apiLimit)
app.use("/api/auth", auth)
app.use("/api/me", me)
app.use("/api/public", publicRoutes)
app.use("/api/reports", reports)
app.use("/api/users", users)
app.use("/api/categories", categories)
app.use("/api/regions", regions)
app.use("/api/messages", messages)
app.use("/api/notifications", notifications)
app.use("/api/feedback", feedback)
app.use("/api/policies", policies)
app.use("/api/activity", activity)
app.use("/api/stats", stats)
app.use("/api/settings", settings)
app.use("/api/system", system)
app.use("/api/teams", teams)
app.use("/api/shifts", shifts)
app.use("/api/plans", plans)
app.use("/api/partner", partner)
app.use("/api/bots", bots)
app.use(unknownRoute)
app.use(errorHandler)

export default app

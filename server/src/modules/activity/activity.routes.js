import { ActivityAction } from "@prisma/client"
import { Router } from "express"
import { z } from "zod"
import { pageMeta, pageQuery, send, toPage } from "../../lib/http.js"
import prisma from "../../lib/prisma.js"
import { requireRole, requireUser } from "../../middleware/auth.js"
import { validate } from "../../middleware/validate.js"
import { LOG_ROLES } from "../../services/activity.js"

const router = Router()
const NAMES = Object.fromEntries(Object.entries(LOG_ROLES).map(([name, stored]) => [stored, name]))

const query = pageQuery.extend({
  q: z.string().trim().max(100).optional(),
  action: z.enum(ActivityAction).optional(),
  role: z.enum(Object.keys(LOG_ROLES)).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
})

router.get("/", requireUser, requireRole("ADMIN"), validate({ query }), async (req, res) => {
  const { q, action, role, from, to, ...page } = req.input.query
  const where = {
    ...(action && { action }),
    ...(role && { actorRole: LOG_ROLES[role] }),
    ...((from || to) && { createdAt: { gte: from, lte: to } }),
    ...(q && {
      OR: ["description", "actorName", "targetLabel"].map((field) => ({ [field]: { contains: q, mode: "insensitive" } })),
    }),
  }
  const [rows, total] = await Promise.all([
    prisma.activityLog.findMany({ where, orderBy: { createdAt: "desc" }, ...toPage(page) }),
    prisma.activityLog.count({ where }),
  ])
  send(
    res,
    rows.map((row) => ({ ...row, actorRole: NAMES[row.actorRole] ?? null })),
    pageMeta(page, total)
  )
})

export default router

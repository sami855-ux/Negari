import { Router } from "express"
import { z } from "zod"
import { badRequest } from "../../lib/errors.js"
import { done, id, pageMeta, pageQuery, send, toPage } from "../../lib/http.js"
import prisma from "../../lib/prisma.js"
import { requirePermission, requireUser } from "../../middleware/auth.js"
import { validate } from "../../middleware/validate.js"
import { record } from "../../services/activity.js"
import { notify, presentNotification } from "../../services/notify.js"

const router = Router()
router.use(requireUser)

router.get("/", validate({ query: pageQuery.extend({ unread: z.enum(["true"]).optional() }) }), async (req, res) => {
  const { unread, ...page } = req.input.query
  const mine = { recipientId: req.user.id }
  const where = { ...mine, ...(unread && { isRead: false }) }
  const [rows, total, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where,
      include: { createdBy: { select: { id: true, username: true, profilePicture: true, role: true } } },
      orderBy: { createdAt: "desc" },
      ...toPage(page),
    }),
    prisma.notification.count({ where }),
    prisma.notification.count({ where: { ...mine, isRead: false } }),
  ])
  send(res, rows.map(presentNotification), { ...pageMeta(page, total), unread: unreadCount })
})

const read = { isRead: true }

router.post("/read-all", async (req, res) => {
  await prisma.notification.updateMany({ where: { recipientId: req.user.id, isRead: false }, data: read })
  done(res)
})

router.post("/:id/read", validate({ params: id }), async (req, res) => {
  await prisma.notification.updateMany({ where: { id: req.input.params.id, recipientId: req.user.id }, data: read })
  done(res)
})

router.delete("/:id", validate({ params: id }), async (req, res) => {
  await prisma.notification.deleteMany({ where: { id: req.input.params.id, recipientId: req.user.id } })
  done(res)
})

const announcement = z.object({
  title: z.string().trim().min(3, "Add a title").max(80),
  message: z.string().trim().min(5, "Write the announcement").max(500),
  role: z.enum(["CITIZEN", "WORKER", "OFFICER", "ADMIN"]).optional(),
  regionId: z.uuid().optional(),
})

router.post("/announce", requirePermission("canSendNotifications"), validate({ body: announcement }), async (req, res) => {
  const { title, message, role, regionId: chosen } = req.input.body
  const regionId = req.user.role === "ADMIN" ? chosen : req.user.regionId
  if (req.user.role !== "ADMIN" && !regionId) throw badRequest("You need a region before you can send announcements")
  const people = await prisma.user.findMany({
    where: {
      isActive: true,
      id: { not: req.user.id },
      ...(role && { role }),
      // Residents belong to a region through what they reported there.
      ...(regionId && { OR: [{ regionId }, { role: "CITIZEN", reportsSubmitted: { some: { regionId } } }] }),
    },
    select: { id: true },
  })
  if (!people.length) throw badRequest("Nobody matches this choice yet")
  await notify(people.map(({ id }) => id), { type: "SYSTEM_ALERT", title, message, from: req.user })
  await record(req.user, "ANNOUNCEMENT_SENT", { type: "SYSTEM", label: title }, `Sent "${title}" to ${people.length} people`)
  send(res, { sent: people.length })
})

export default router

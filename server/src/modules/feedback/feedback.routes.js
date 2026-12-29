import { Router } from "express"
import { z } from "zod"
import { notFound } from "../../lib/errors.js"
import { done, id, pageMeta, pageQuery, send, toPage } from "../../lib/http.js"
import prisma from "../../lib/prisma.js"
import { requirePermission, requireRole, requireUser } from "../../middleware/auth.js"
import { validate } from "../../middleware/validate.js"
import { notify } from "../../services/notify.js"
import { TEXTS } from "../../services/texts.js"
import { scopeFor } from "../reports/reports.access.js"
import { codeOf } from "../reports/reports.present.js"
import { person } from "../users/users.service.js"

const router = Router()
router.use(requireUser, requireRole("OFFICER", "ADMIN"))

const include = {
  report: {
    select: {
      id: true,
      number: true,
      title: true,
      isAnonymous: true,
      reporterId: true,
      reporter: { select: person },
      assignedTo: { select: person },
      assignedToWorker: { select: person },
    },
  },
}

const present = ({ report: { number, reporterId: _id, isAnonymous, reporter, ...report }, ...feedback }) => ({
  ...feedback,
  report: { ...report, code: codeOf(number) },
  from: isAnonymous ? null : reporter,
})

const query = pageQuery.extend({ officerId: z.uuid().optional(), rating: z.coerce.number().int().min(1).max(5).optional() })

router.get("/", validate({ query }), async (req, res) => {
  const { officerId, rating, ...page } = req.input.query
  const base = { report: { AND: [scopeFor(req.user), officerId ? { assignedToId: officerId } : {}] } }
  const where = { ...base, ...(rating && { rating }) }
  const [rows, total, average, spread] = await Promise.all([
    prisma.feedback.findMany({ where, include, orderBy: { createdAt: "desc" }, ...toPage(page) }),
    prisma.feedback.count({ where }),
    prisma.feedback.aggregate({ where: base, _avg: { rating: true }, _count: true }),
    prisma.feedback.groupBy({ by: ["rating"], where: base, _count: true }),
  ])
  send(res, rows.map(present), {
    ...pageMeta(page, total),
    average: average._avg.rating,
    count: average._count,
    spread: Object.fromEntries([1, 2, 3, 4, 5].map((stars) => [stars, spread.find((row) => row.rating === stars)?._count ?? 0])),
  })
})

const find = async (req) => {
  const feedback = await prisma.feedback.findFirst({ where: { id: req.input.params.id, report: scopeFor(req.user) }, include })
  if (!feedback) throw notFound("This feedback")
  return feedback
}

router.post(
  "/:id/reply",
  requirePermission("canRespondToFeedback"),
  validate({ params: id, body: z.object({ reply: z.string().trim().min(2, "Write a reply first").max(1000) }) }),
  async (req, res) => {
    const { id: feedbackId, report } = await find(req)
    const updated = await prisma.feedback.update({
      where: { id: feedbackId },
      data: { reply: req.input.body.reply, repliedAt: new Date() },
      include,
    })
    await notify(report.reporterId, {
      type: "FEEDBACK",
      title: TEXTS.feedbackReply.title,
      message: updated.reply,
      metadata: { reportId: report.id, code: codeOf(report.number) },
      from: req.user,
    })
    send(res, present(updated))
  }
)

router.delete("/:id", requirePermission("canManageFeedback"), validate({ params: id }), async (req, res) => {
  const { id: feedbackId } = await find(req)
  await prisma.feedback.delete({ where: { id: feedbackId } })
  done(res)
})

export default router

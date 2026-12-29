import { Router } from "express"
import { z } from "zod"
import { conflict } from "../../lib/errors.js"
import { created, done, id, send } from "../../lib/http.js"
import prisma from "../../lib/prisma.js"
import { requirePermission, requireUser } from "../../middleware/auth.js"
import { validate } from "../../middleware/validate.js"
import { record } from "../../services/activity.js"

const router = Router()

const body = z.object({
  name: z.string().trim().min(2, "Enter a name").max(60),
  description: z.string().trim().max(300).nullish(),
  icon: z.string().trim().max(40).nullish(),
  color: z.string().regex(/^#[0-9a-f]{6}$/i, "Use a color like #1D5FD6").nullish(),
  teamId: z.uuid().nullish(),
})

const log = (req, category, what) =>
  record(req.user, "CATEGORY_CHANGED", { type: "CATEGORY", id: category.id, label: category.name }, `${what} the category ${category.name}`)

router.get("/", async (_req, res) => {
  const rows = await prisma.reportCategory.findMany({ orderBy: { name: "asc" }, include: { team: { select: { id: true, name: true, kind: true } }, _count: { select: { reports: true } } } })
  send(res, rows.map(({ _count, teamId: _team, ...category }) => ({ ...category, reportCount: _count.reports })))
})

router.use(requireUser, requirePermission("canManageCategories"))

router.post("/", validate({ body }), async (req, res) => {
  const category = await prisma.reportCategory.create({ data: req.input.body })
  await log(req, category, "Added")
  created(res, category)
})

router.patch("/:id", validate({ params: id, body: body.partial() }), async (req, res) => {
  const category = await prisma.reportCategory.update({ where: { id: req.input.params.id }, data: req.input.body })
  await log(req, category, "Changed")
  send(res, category)
})

router.delete("/:id", validate({ params: id }), async (req, res) => {
  const used = await prisma.report.count({ where: { categoryId: req.input.params.id } })
  if (used) throw conflict(`${used === 1 ? "1 report uses" : `${used} reports use`} this category. Move them first.`, "IN_USE")
  const category = await prisma.reportCategory.delete({ where: { id: req.input.params.id } })
  await log(req, category, "Removed")
  done(res)
})

export default router

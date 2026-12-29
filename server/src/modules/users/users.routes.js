import { Router } from "express"
import { z } from "zod"
import { badRequest, notFound } from "../../lib/errors.js"
import { created, done, id, pageMeta, pageQuery, send, toPage } from "../../lib/http.js"
import prisma from "../../lib/prisma.js"
import { requirePermission, requireUser } from "../../middleware/auth.js"
import { validate } from "../../middleware/validate.js"
import { email, username } from "../auth/auth.schemas.js"
import { OPEN, closeAccount, contactFilter, invite, listed, person, updateUser } from "./users.service.js"

const router = Router()
router.use(requireUser)

const role = z.enum(["CITIZEN", "WORKER", "OFFICER", "ADMIN"])
const regionId = z.uuid().nullable()

const listQuery = pageQuery.extend({
  q: z.string().trim().max(100).optional(),
  role: role.optional(),
  status: z.enum(["active", "paused"]).optional(),
})

router.get("/", requirePermission("canViewUsers"), validate({ query: listQuery }), async (req, res) => {
  const { q, role, status, ...page } = req.input.query
  const base = {
    deletedAt: null,
    ...(status && { isActive: status === "active" }),
    ...(q && { OR: [{ username: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }] }),
  }
  const where = { ...base, ...(role && { role }) }
  const [users, total, roles] = await Promise.all([
    prisma.user.findMany({ where, select: listed, orderBy: { createdAt: "desc" }, ...toPage(page) }),
    prisma.user.count({ where }),
    prisma.user.groupBy({ by: ["role"], where: base, _count: true }),
  ])
  send(res, users, { ...pageMeta(page, total), roles: Object.fromEntries(roles.map((row) => [row.role, row._count])) })
})

router.get("/workers", requirePermission("canAssignReports"), async (req, res) => {
  const workers = await prisma.user.findMany({
    where: { role: "WORKER", isActive: true, deletedAt: null },
    select: {
      ...person,
      isOnline: true,
      regionId: true,
      region: { select: { name: true } },
      _count: { select: { reportsAssignedToWorker: { where: { status: { in: OPEN } } } } },
    },
  })
  const rows = workers.map(({ _count, regionId, region, ...worker }) => ({
    ...worker,
    region: region?.name ?? null,
    isNearby: Boolean(regionId) && regionId === req.user.regionId,
    openTasks: _count.reportsAssignedToWorker,
  }))
  send(res, rows.sort((a, b) => b.isNearby - a.isNearby || a.openTasks - b.openTasks || a.username.localeCompare(b.username)))
})

router.get("/contacts", validate({ query: z.object({ q: z.string().trim().max(100).default("") }) }), async (req, res) => {
  const users = await prisma.user.findMany({
    where: {
      AND: [
        await contactFilter(req.user),
        { id: { not: req.user.id }, isActive: true, username: { contains: req.input.query.q, mode: "insensitive" } },
      ],
    },
    select: { ...person, isOnline: true, lastSeen: true },
    orderBy: { username: "asc" },
    take: 20,
  })
  send(res, users)
})

router.get("/:id", requirePermission("canViewUsers"), validate({ params: id }), async (req, res) => {
  const user = await prisma.user.findFirst({ where: { id: req.input.params.id, deletedAt: null }, select: listed })
  if (!user) throw notFound("This person")
  const mine = { CITIZEN: "reporterId", WORKER: "assignedToWorkerId", OFFICER: "assignedToId" }[user.role]
  // An anonymous report must not turn up under the name of the person who sent it.
  const where = mine && { [mine]: user.id, ...(user.role === "CITIZEN" && { isAnonymous: false }) }
  const [statuses, rating, reports] = await Promise.all([
    where ? prisma.report.groupBy({ by: ["status"], where, _count: true }) : [],
    mine && mine !== "reporterId" ? prisma.feedback.aggregate({ where: { report: { [mine]: user.id } }, _avg: { rating: true }, _count: true }) : null,
    where
      ? prisma.report.findMany({
          where,
          select: { id: true, number: true, title: true, status: true, severity: true, createdAt: true },
          orderBy: { createdAt: "desc" },
          take: 10,
        })
      : [],
  ])
  send(res, {
    ...user,
    statuses: Object.fromEntries(statuses.map((row) => [row.status, row._count])),
    rating: rating?._count ? { average: rating._avg.rating, count: rating._count } : null,
    reports: reports.map(({ number, ...report }) => ({ ...report, code: `NG-${String(number).padStart(5, "0")}` })),
  })
})

router.post(
  "/invite",
  requirePermission("canAssignUserRoles"),
  validate({ body: z.object({ username, email, role, regionId: regionId.default(null) }) }),
  async (req, res) => created(res, await invite(req.input.body, req.user))
)

router.patch(
  "/:id",
  requirePermission("canEditUsers"),
  validate({
    params: id,
    body: z.object({ username: username.optional(), role: role.optional(), regionId: regionId.optional(), isActive: z.boolean().optional() }),
  }),
  async (req, res) => {
    if (req.input.params.id === req.user.id) throw badRequest("Change your own account from your profile", "OWN_ACCOUNT")
    send(res, await updateUser(req.input.params.id, req.input.body, req.user, req.can))
  }
)

router.delete("/:id", requirePermission("canSuspendUsers"), validate({ params: id }), async (req, res) => {
  if (req.input.params.id === req.user.id) throw badRequest("Close your own account from your profile", "OWN_ACCOUNT")
  const user = await prisma.user.findFirst({ where: { id: req.input.params.id, deletedAt: null } })
  if (!user) throw notFound("This person")
  await closeAccount(user, req.user)
  done(res)
})

export default router

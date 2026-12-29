import { Router } from "express"
import { z } from "zod"
import { send } from "../../lib/http.js"
import prisma from "../../lib/prisma.js"
import { requirePermission, requireUser } from "../../middleware/auth.js"
import { validate } from "../../middleware/validate.js"
import { record } from "../../services/activity.js"
import { PERMISSIONS, clearPolicyCache, loadPolicies } from "../../services/permissions.js"

const router = Router()
router.use(requireUser, requirePermission("canToggleSystemPolicy"))

router.get("/", async (_req, res) => send(res, await loadPolicies()))

router.put(
  "/:role",
  validate({
    params: z.object({ role: z.enum(["CITIZEN", "WORKER", "OFFICER", "ADMIN"]) }),
    body: z.object({ permissions: z.partialRecord(z.enum(PERMISSIONS), z.boolean()) }),
  }),
  async (req, res) => {
    const { role } = req.input.params
    const permissions = { ...(await loadPolicies())[role], ...req.input.body.permissions }
    await prisma.systemPolicy.upsert({
      where: { role },
      create: { role, permissions },
      update: { permissions, isActive: true },
    })
    clearPolicyCache()
    await record(req.user, "POLICY_CHANGED", { type: "POLICY", label: role }, `Changed what ${role.toLowerCase()}s can do`, req.input.body.permissions)
    send(res, await loadPolicies())
  }
)

export default router

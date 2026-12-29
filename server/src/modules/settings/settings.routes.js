import { Router } from "express"
import { send } from "../../lib/http.js"
import { requirePermission, requireUser } from "../../middleware/auth.js"
import { validate } from "../../middleware/validate.js"
import { record } from "../../services/activity.js"
import { getSettings, saveSettings, settingsSchema } from "../../services/settings.js"

const router = Router()
router.use(requireUser, requirePermission("canManageSettings"))

router.get("/", async (_req, res) => send(res, await getSettings()))

router.patch("/", validate({ body: settingsSchema.partial() }), async (req, res) => {
  const settings = await saveSettings(req.input.body)
  await record(req.user, "SETTING_CHANGED", { type: "SETTING" }, "Changed the general settings", req.input.body)
  send(res, settings)
})

export default router

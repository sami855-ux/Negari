import { Router } from "express"
import { z } from "zod"
import { badRequest } from "../../lib/errors.js"
import { done, send } from "../../lib/http.js"
import { removeFiles, saveImage } from "../../lib/storage.js"
import { partnerLimit } from "../../middleware/limits.js"
import { proofFiles } from "../../middleware/upload.js"
import { validate } from "../../middleware/validate.js"
import { getSettings } from "../../services/settings.js"
import * as partner from "../reports/reports.partner.js"
import { checkProof } from "../reports/reports.proof.js"
import { reason, resolve } from "../reports/reports.schemas.js"
import { finish } from "../reports/reports.service.js"

const router = Router()
router.use(partnerLimit)

const params = z.object({ token: z.string().regex(/^[0-9a-f]{64}$/, "This link is not complete") })
const accept = z.object({
  reference: z.string().trim().max(60).optional(),
  promisedAt: z.coerce.date().optional(),
})

const withPhotos = async (req, work) => {
  const photos = await Promise.all((req.files ?? []).map((file) => saveImage(file, "proof")))
  return work(photos).catch((error) => {
    removeFiles(photos)
    throw error
  })
}

router.get("/:token", validate({ params }), async (req, res) => {
  res.set("cache-control", "no-store")
  send(res, await partner.getForPartner(req.input.params.token))
})

router.post("/:token/accept", validate({ params, body: accept }), async (req, res) =>
  send(res, await partner.accept(req.input.params.token, req.input.body))
)

router.post("/:token/update", proofFiles, validate({ params, body: reason }), async (req, res) =>
  send(res, await withPhotos(req, (photos) => partner.update(req.input.params.token, req.input.body, photos)))
)

router.post("/:token/complete", proofFiles, validate({ params, body: resolve }), async (req, res) => {
  if (!req.files?.length) throw badRequest("Add a photo of the finished work", "PHOTO_NEEDED")
  const { note, ...position } = req.input.body
  const settings = await getSettings()
  send(
    res,
    await withPhotos(req, (images) =>
      partner.complete(req.input.params.token, async (report) =>
        finish(report, { note, images, proof: await checkProof(report, req.files, position, settings) })
      )
    )
  )
})

router.post("/:token/decline", validate({ params, body: reason }), async (req, res) => {
  await partner.decline(req.input.params.token, req.input.body)
  done(res)
})

export default router

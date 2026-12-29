import { conflict } from "../lib/errors.js"
import prisma from "../lib/prisma.js"

const KEY = /^[\w-]{8,80}$/
const ABANDONED = 10 * 60_000

const claim = async (id) => {
  const { count } = await prisma.sentRequest.createMany({ data: { id }, skipDuplicates: true })
  if (count) return null
  const { count: isAbandoned } = await prisma.sentRequest.updateMany({
    where: { id, status: null, createdAt: { lt: new Date(Date.now() - ABANDONED) } },
    data: { createdAt: new Date() },
  })
  if (isAbandoned) return null
  const earlier = await prisma.sentRequest.findUnique({ where: { id } })
  if (!earlier?.status) throw conflict("This is still being sent. Try again in a moment.", "STILL_SENDING")
  return earlier
}

/** A phone that loses its connection can't know if its request arrived. It sends the same key again and gets the first answer. */
export const once = async (req, res, next) => {
  const key = req.get("idempotency-key")
  if (!key || !KEY.test(key)) return next()
  const id = `${req.user.id}:${key}`
  const earlier = await claim(id)
  if (earlier) return res.status(earlier.status).json(earlier.body)

  const json = res.json.bind(res)
  res.json = (body) => {
    const isKept = res.statusCode < 300
    const saving = isKept
      ? prisma.sentRequest.update({ where: { id }, data: { status: res.statusCode, body: JSON.parse(JSON.stringify(body)) } })
      : prisma.sentRequest.delete({ where: { id } })
    saving.catch((error) => req.log?.warn({ err: error }, "The answer to a request could not be kept")).finally(() => json(body))
    return res
  }
  next()
}

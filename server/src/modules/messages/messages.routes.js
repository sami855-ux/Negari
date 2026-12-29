import { Router } from "express"
import { z } from "zod"
import { badRequest, forbidden, notFound } from "../../lib/errors.js"
import { created, done, id, send } from "../../lib/http.js"
import prisma from "../../lib/prisma.js"
import { removeFiles, saveImage } from "../../lib/storage.js"
import { requireUser } from "../../middleware/auth.js"
import { writeLimit } from "../../middleware/limits.js"
import { oneImage } from "../../middleware/upload.js"
import { validate } from "../../middleware/validate.js"
import { emitTo, isOnline } from "../../realtime/socket.js"
import { notify } from "../../services/notify.js"
import { TEXTS } from "../../services/texts.js"
import { contactFilter, person } from "../users/users.service.js"

const router = Router()
router.use(requireUser)

const contact = { ...person, isOnline: true, lastSeen: true, isActive: true }

const between = (a, b) => ({
  OR: [
    { participantAId: a, participantBId: b },
    { participantAId: b, participantBId: a },
  ],
})

const findContact = async (me, userId) => {
  if (me.id === userId) throw badRequest("You can't message yourself")
  const other = await prisma.user.findUnique({ where: { id: userId }, select: contact })
  if (!other) throw notFound("This person")
  return other
}

const mayWrite = async (me, other) => {
  if (!other.isActive) throw forbidden("This person no longer uses Negari")
  const allowed = await prisma.user.count({ where: { AND: [{ id: other.id }, await contactFilter(me)] } })
  const started = allowed || (await prisma.conversation.count({ where: { ...between(me.id, other.id), messages: { some: {} } } }))
  if (!started) throw forbidden("You can only message people you share a report with")
}

const present = (message, me) => ({
  id: message.id,
  conversationId: message.conversationId,
  isMine: message.senderId === me.id,
  senderId: message.senderId,
  text: message.content,
  image: message.attachmentUrl,
  isRead: message.isRead,
  createdAt: message.createdAt,
})

router.get("/", async (req, res) => {
  const rows = await prisma.conversation.findMany({
    where: { OR: [{ participantAId: req.user.id }, { participantBId: req.user.id }], messages: { some: {} } },
    include: {
      participantA: { select: contact },
      participantB: { select: contact },
      messages: { orderBy: { createdAt: "desc" }, take: 1 },
      _count: { select: { messages: { where: { isRead: false, senderId: { not: req.user.id } } } } },
    },
    orderBy: { updatedAt: "desc" },
    take: 100,
  })
  send(
    res,
    rows.map((row) => ({
      id: row.id,
      with: row.participantAId === req.user.id ? row.participantB : row.participantA,
      last: present(row.messages[0], req.user),
      unread: row._count.messages,
    }))
  )
})

router.get(
  "/with/:id",
  validate({ params: id, query: z.object({ before: z.coerce.date().optional() }) }),
  async (req, res) => {
    const other = await findContact(req.user, req.input.params.id)
    const { before } = req.input.query
    const conversation = await prisma.conversation.findFirst({ where: between(req.user.id, other.id) })
    const rows = conversation
      ? await prisma.message.findMany({
          where: { conversationId: conversation.id, ...(before && { createdAt: { lt: before } }) },
          orderBy: { createdAt: "desc" },
          take: 50,
        })
      : []
    send(res, { with: other, messages: rows.reverse().map((row) => present(row, req.user)) }, { hasMore: rows.length === 50 })
  }
)

router.post(
  "/with/:id",
  writeLimit,
  oneImage("image"),
  validate({ params: id, body: z.object({ text: z.string().trim().max(4000).optional() }) }),
  async (req, res) => {
    const text = req.input.body.text || null
    if (!text && !req.file) throw badRequest("Write a message or add a photo")
    const other = await findContact(req.user, req.input.params.id)
    await mayWrite(req.user, other)
    const image = req.file ? await saveImage(req.file, "messages") : null
    const conversation =
      (await prisma.conversation.findFirst({ where: between(req.user.id, other.id) })) ??
      (await prisma.conversation.create({ data: { participantAId: req.user.id, participantBId: other.id } }))
    const delivered = isOnline(other.id)
    const [message] = await prisma.$transaction([
      prisma.message.create({
        data: {
          conversationId: conversation.id,
          senderId: req.user.id,
          type: image ? "IMAGE" : "TEXT",
          content: text,
          attachmentUrl: image,
          isDelivered: delivered,
          deliveredAt: delivered ? new Date() : null,
        },
      }),
      prisma.conversation.update({ where: { id: conversation.id }, data: { updatedAt: new Date() } }),
    ])
    emitTo(other.id, "message", present(message, other))
    if (!delivered) {
      await notify(other.id, {
        type: "MESSAGE",
        title: req.user.username,
        message: text?.slice(0, 140) ?? TEXTS.photo,
        metadata: { userId: req.user.id },
        from: req.user,
      })
    }
    created(res, present(message, req.user))
  }
)

router.post("/with/:id/read", validate({ params: id }), async (req, res) => {
  const { count } = await prisma.message.updateMany({
    where: { conversation: between(req.user.id, req.input.params.id), senderId: req.input.params.id, isRead: false },
    data: { isRead: true, readAt: new Date() },
  })
  if (count) emitTo(req.input.params.id, "message:read", { by: req.user.id })
  done(res)
})

router.delete("/:id", validate({ params: id }), async (req, res) => {
  const message = await prisma.message.findUnique({ where: { id: req.input.params.id }, include: { conversation: true } })
  if (message?.senderId !== req.user.id) throw notFound("This message")
  await prisma.message.delete({ where: { id: message.id } })
  removeFiles([message.attachmentUrl])
  const { participantAId, participantBId } = message.conversation
  emitTo(participantAId === req.user.id ? participantBId : participantAId, "message:deleted", { id: message.id, from: req.user.id })
  done(res)
})

export default router

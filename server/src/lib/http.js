import { z } from "zod"

export const send = (res, data, meta) => res.json(meta ? { data, meta } : { data })
export const created = (res, data) => res.status(201).json({ data })
export const done = (res) => res.status(204).end()

export const pageQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
})

export const toPage = ({ page, pageSize }) => ({ skip: (page - 1) * pageSize, take: pageSize })
export const pageMeta = ({ page, pageSize }, total) => ({
  page,
  pageSize,
  total,
  pages: Math.max(1, Math.ceil(total / pageSize)),
})

export const id = z.object({ id: z.uuid() })

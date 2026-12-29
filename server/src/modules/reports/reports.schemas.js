import { z } from "zod"
import { pageQuery } from "../../lib/http.js"

export const STATUSES = ["PENDING", "NEEDS_MORE_INFO", "VERIFIED", "IN_PROGRESS", "RESOLVED", "REJECTED"]
export const SEVERITIES = ["LOW", "MEDIUM", "HIGH", "CRITICAL"]

const flag = z.union([z.boolean(), z.enum(["true", "false"]).transform((value) => value === "true")])
const many = (values) =>
  z
    .string()
    .transform((value) => value.split(",").filter(Boolean))
    .pipe(z.array(z.enum(values)))

export const point = z.object({
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
})

const title = z.string().trim().min(4, "Give the problem a short title").max(120, "Keep the title under 120 characters")
const description = z.string().trim().min(10, "Describe the problem in a sentence or two").max(3000, "That description is too long")
const tags = z
  .preprocess((value) => (typeof value === "string" ? value.split(",") : value), z.array(z.string().trim().max(30)).max(8))
  .transform((values) => [...new Set(values.filter(Boolean))])

export const create = point.extend({
  title,
  description,
  categoryId: z.uuid().optional(),
  isUrgent: flag.default(false),
  isAnonymous: flag.default(false),
  tags: tags.default([]),
  address: z.string().trim().max(200).optional(),
  city: z.string().trim().max(100).optional(),
  area: z.string().trim().max(100).optional(),
})

export const edit = z
  .object({
    title,
    description,
    categoryId: z.uuid().nullable(),
    severity: z.enum(SEVERITIES),
    isPublic: z.boolean(),
    address: z.string().trim().max(200).nullable(),
    ...point.shape,
  })
  .partial()

export const list = pageQuery.extend({
  status: many(STATUSES).optional(),
  severity: many(SEVERITIES).optional(),
  categoryId: z.uuid().optional(),
  regionId: z.uuid().optional(),
  officerId: z.uuid().optional(),
  workerId: z.uuid().optional(),
  q: z.string().trim().max(100).optional(),
  overdue: flag.optional(),
  unassigned: flag.optional(),
  held: flag.optional(),
  danger: flag.optional(),
  teamId: z.uuid().optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  sort: z.enum(["newest", "oldest", "due", "support"]).default("newest"),
})

export const feed = pageQuery.extend({
  latitude: z.coerce.number().min(-90).max(90).optional(),
  longitude: z.coerce.number().min(-180).max(180).optional(),
  radius: z.coerce.number().min(100).max(50_000).default(5000),
  status: many(["VERIFIED", "IN_PROGRESS", "RESOLVED"]).optional(),
  categoryId: z.uuid().optional(),
})

export const nearby = point.extend({ categoryId: z.uuid().optional() })

const note = (message) => z.string().trim().min(3, message).max(1000)
export const verify = z.object({ severity: z.enum(SEVERITIES).optional(), categoryId: z.uuid().optional(), note: z.string().trim().max(1000).optional() })
export const reason = z.object({ note: note("Say why in a few words") })
export const assign = z.object({ workerId: z.uuid("Choose a worker"), note: z.string().trim().max(1000).optional() })
export const reassign = z
  .object({ officerId: z.uuid().optional(), teamId: z.uuid().optional(), note: z.string().trim().max(1000).optional() })
  .refine(({ officerId, teamId }) => Boolean(officerId) !== Boolean(teamId), { message: "Choose who gets the report", path: ["officerId"] })
export const resolve = point.partial().extend({ note: note("Say what was done"), accuracy: z.coerce.number().min(0).max(100_000).optional() })
export const hold = z
  .object({
    reason: z.enum(["PARTS", "WEATHER", "ACCESS", "OTHER_CREW", "SAFETY", "OTHER"], "Choose a reason"),
    note: z.string().trim().max(1000).optional(),
    until: z.coerce.date().refine((date) => date > new Date(), "Choose a day that is still to come").optional(),
  })
  .refine(({ reason, note }) => reason !== "OTHER" || note, { message: "Say why in a few words", path: ["note"] })
export const merge = z.object({ reportId: z.uuid("Choose a report") })
export const cost = z.object({
  kind: z.enum(["MATERIAL", "LABOR", "TRANSPORT", "OTHER"]),
  name: z.string().trim().min(2, "Say what it was for").max(100),
  quantity: z.coerce.number().positive("Enter how much").max(1_000_000).default(1),
  unit: z.string().trim().max(20).optional(),
  unitPrice: z.coerce.number().min(0, "Enter a price").max(100_000_000),
})
export const confirm = z.object({
  rating: z.coerce.number().int().min(1, "Choose 1 to 5 stars").max(5),
  comment: z.string().trim().max(1000).optional(),
})
export const comment = z.object({ body: z.string().trim().min(1, "Write a comment first").max(1000), isInternal: flag.default(false) })

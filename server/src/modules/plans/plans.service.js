import { boundingBox, distanceMeters } from "../../lib/geo.js"
import prisma from "../../lib/prisma.js"
import { formatLocal } from "../../lib/time.js"
import { notify } from "../../services/notify.js"
import { TEXTS } from "../../services/texts.js"
import { findRegion } from "../reports/reports.routing.js"

const DAY = 86_400_000
const YEAR = 365 * DAY
// People this close to the edge are affected too.
const MARGIN = 300

export const include = {
  category: { select: { id: true, name: true, icon: true, color: true } },
  region: { select: { id: true, name: true } },
}

export const stateOf = ({ startsAt, endsAt, cancelledAt }, now = new Date()) =>
  cancelledAt ? "CANCELLED" : endsAt < now ? "DONE" : startsAt <= now ? "NOW" : "PLANNED"

export const present = ({ categoryId: _category, regionId: _region, createdById: _by, ...plan }) => ({ ...plan, state: stateOf(plan) })

export const upcoming = () => ({ cancelledAt: null, endsAt: { gt: new Date() } })

export const covers = (plan, point) => distanceMeters(plan, point) <= plan.radius

const findResidents = async (plan) => {
  const near = { location: boundingBox(plan, plan.radius + MARGIN), createdAt: { gt: new Date(Date.now() - YEAR) } }
  const people = await prisma.user.findMany({
    where: {
      role: "CITIZEN",
      isActive: true,
      OR: [...(plan.regionId ? [{ regionId: plan.regionId }] : []), { reportsSubmitted: { some: near } }, { supports: { some: { report: near } } }],
    },
    select: { id: true },
  })
  return people.map(({ id }) => id)
}

const tell = async (plan, title, from) => {
  const when = { en: formatLocal(plan.startsAt), am: formatLocal(plan.startsAt, "am") }
  const people = await findResidents(plan)
  await notify(people, {
    type: "PLANNED_WORK",
    title: title ?? TEXTS.planned(when),
    message: title === TEXTS.planMoved.title ? { en: `${plan.title}: ${when.en}`, am: `${plan.title}፦ ${when.am}` } : plan.title,
    metadata: { planId: plan.id },
    from,
  })
  return people.length
}

export const createPlan = async (input, user) => {
  const region = await findRegion(input)
  const plan = await prisma.plannedWork.create({ data: { ...input, regionId: region?.id, createdById: user.id }, include })
  return { ...present(plan), told: await tell(plan, null, user) }
}

export const changePlan = async (before, input, user) => {
  const region = input.latitude === undefined ? undefined : await findRegion(input)
  const plan = await prisma.plannedWork.update({ where: { id: before.id }, data: { ...input, ...(region && { regionId: region.id }) }, include })
  const isMoved = plan.startsAt.getTime() !== before.startsAt.getTime() || plan.endsAt.getTime() !== before.endsAt.getTime()
  if (isMoved) await tell(plan, TEXTS.planMoved.title, user)
  return present(plan)
}

export const cancelPlan = async (before, user) => {
  const plan = await prisma.plannedWork.update({ where: { id: before.id }, data: { cancelledAt: new Date() }, include })
  if (before.endsAt > new Date()) await tell(plan, TEXTS.planCancelled.title, user)
  return present(plan)
}

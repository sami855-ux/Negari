import prisma from "../lib/prisma.js"
import { localTime } from "../lib/time.js"

export const isAway = ({ awayFrom, awayUntil } = {}, at = new Date()) =>
  Boolean(awayFrom) && awayFrom <= at && (!awayUntil || awayUntil > at)

export const working = { isActive: true, deletedAt: null }

export const notAway = (at = new Date()) => ({
  OR: [{ awayFrom: null }, { awayFrom: { gt: at } }, { awayUntil: { lte: at } }],
})

const idsOf = (rows) => rows.map(({ id }) => id)

export const findAdmins = async () =>
  idsOf(await prisma.user.findMany({ where: { role: "ADMIN", ...working }, select: { id: true } }))

/** Messages for someone who is away also reach the person who stands in for them. */
export const withDeputies = async (userIds) => {
  const away = await prisma.user.findMany({
    where: { id: { in: userIds }, deputyId: { not: null }, awayFrom: { lte: new Date() } },
    select: { awayFrom: true, awayUntil: true, deputyId: true },
  })
  return [...new Set([...userIds, ...away.filter((user) => isAway(user)).map(({ deputyId }) => deputyId)])]
}

const covers = ({ days, startsAt, endsAt }, { day, minutes }) => {
  if (startsAt < endsAt) return days.includes(day) && minutes >= startsAt && minutes < endsAt
  // A night shift belongs to the day it starts on.
  return (days.includes(day) && minutes >= startsAt) || (days.includes((day + 6) % 7) && minutes < endsAt)
}

export const isOnShift = (shift, at = new Date()) => covers(shift, localTime(at))

/** Who answers an emergency right now: the shift, else the area's officers, else the administrators. */
export const findOnCall = async ({ regionId, assignedToId }) => {
  const shifts = await prisma.shift.findMany({
    where: { OR: [{ regionId: null }, ...(regionId ? [{ regionId }] : [])], user: { ...working, ...notAway() } },
  })
  const now = localTime()
  const onShift = shifts.filter((shift) => covers(shift, now)).map(({ userId }) => userId)
  if (onShift.length) return [...new Set(onShift)]
  const officers = await prisma.user.findMany({
    where: { role: "OFFICER", ...working, ...notAway(), AND: [{ OR: [{ id: assignedToId ?? "" }, ...(regionId ? [{ regionId }] : [])] }] },
    select: { id: true },
  })
  return officers.length ? idsOf(officers) : findAdmins()
}

/** Everyone who could help when the first people don't answer. */
export const findEveryoneNear = async ({ regionId, teamId, assignedToId }) => {
  const near = [{ id: assignedToId ?? "" }, ...(regionId ? [{ regionId }] : []), ...(teamId ? [{ teamId }] : [])]
  const officers = await prisma.user.findMany({ where: { role: "OFFICER", ...working, OR: near }, select: { id: true } })
  return [...new Set([...idsOf(officers), ...(await findAdmins())])]
}

import { centerOf, distanceMeters, isInside } from "../../lib/geo.js"
import prisma from "../../lib/prisma.js"
import { isAway, working } from "../../services/people.js"
import { openReports } from "../users/users.service.js"

const staffing = {
  id: true,
  regionId: true,
  awayFrom: true,
  awayUntil: true,
  deputy: { select: { id: true, isActive: true, awayFrom: true, awayUntil: true } },
}

/** Someone who is away is replaced by their deputy. Without one, they are left out. */
const present = (officers) =>
  officers
    .map((officer) => {
      if (!isAway(officer)) return officer.id
      return officer.deputy?.isActive && !isAway(officer.deputy) ? officer.deputy.id : null
    })
    .filter(Boolean)

const leastBusy = async (ids) => {
  if (!ids.length) return null
  const officers = await prisma.user.findMany({
    where: { id: { in: ids } },
    select: { id: true, _count: { select: { reportsAssignedToMe: { where: openReports } } } },
  })
  return officers.sort((a, b) => a._count.reportsAssignedToMe - b._count.reportsAssignedToMe)[0]?.id ?? null
}

export const findRegion = async (point) => {
  const regions = await prisma.region.findMany({ select: { id: true, name: true, polygon: true } })
  return regions.find((region) => isInside(point, region.polygon)) ?? null
}

const officersNear = async (point) => {
  const regions = await prisma.region.findMany({ include: { users: { where: { role: "OFFICER", ...working }, select: staffing } } })
  const staffed = regions.map((region) => ({ ...region, ids: present(region.users) })).filter(({ ids }) => ids.length)
  const exact = staffed.find((region) => isInside(point, region.polygon))
  if (exact) return exact.ids
  const nearest = staffed
    .filter(({ polygon }) => centerOf(polygon))
    .sort((a, b) => distanceMeters(point, centerOf(a.polygon)) - distanceMeters(point, centerOf(b.polygon)))[0]
  return nearest?.ids ?? []
}

export const officerOfTeam = async (teamId, regionId) => {
  const members = await prisma.user.findMany({ where: { teamId, role: "OFFICER", ...working }, select: staffing })
  const local = present(members.filter((member) => regionId && member.regionId === regionId))
  return leastBusy(local.length ? local : present(members))
}

/** The team of the category goes first. Everything else belongs to the officers of the area. */
export const findOffice = async (point, categoryId) => {
  const region = await findRegion(point)
  const team = categoryId ? await prisma.team.findFirst({ where: { categories: { some: { id: categoryId } } } }) : null
  const officerId = team?.kind === "INTERNAL" ? await officerOfTeam(team.id, region?.id) : null
  return { region, teamId: team?.id ?? null, officerId: officerId ?? (await leastBusy(await officersNear(point))) }
}

export const findColleague = async (report) => {
  const officer = report.assignedToId && (await prisma.user.findUnique({ where: { id: report.assignedToId }, select: staffing }))
  if (officer?.deputy?.isActive && !isAway(officer.deputy)) return officer.deputy.id
  const circles = [...(report.teamId ? [{ teamId: report.teamId }] : []), ...(report.regionId ? [{ regionId: report.regionId }] : [])]
  if (!circles.length) return null
  const others = await prisma.user.findMany({
    where: { role: "OFFICER", ...working, id: { not: report.assignedToId ?? undefined }, OR: circles },
    select: staffing,
  })
  return leastBusy(others.filter((colleague) => !isAway(colleague)).map(({ id }) => id))
}

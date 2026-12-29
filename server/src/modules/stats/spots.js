import { distanceMeters } from "../../lib/geo.js"
import prisma from "../../lib/prisma.js"
import { scopeFor } from "../reports/reports.access.js"
import { sumOf } from "../reports/reports.costs.js"
import { codeOf } from "../reports/reports.present.js"

const RADIUS = 60
const LEAST = 3
const DAY = 86_400_000

const meanOf = (rows, key) => rows.reduce((sum, { location }) => sum + location[key], 0) / rows.length

/** Puts reports of one kind that lie close together into one spot. */
const group = (reports) => {
  const spots = []
  for (const report of reports) {
    const near = spots
      .map((spot) => ({ spot, distance: distanceMeters(spot.center, report.location) }))
      .filter(({ distance }) => distance <= RADIUS)
      .sort((a, b) => a.distance - b.distance)[0]?.spot
    if (!near) spots.push({ center: { latitude: report.location.latitude, longitude: report.location.longitude }, reports: [report] })
    else {
      near.reports.push(report)
      near.center = { latitude: meanOf(near.reports, "latitude"), longitude: meanOf(near.reports, "longitude") }
    }
  }
  return spots
}

export const findSpots = async (user, { months }) => {
  const since = new Date(Date.now() - months * 30.44 * DAY)
  const [reports, plans] = await Promise.all([
    prisma.report.findMany({
      where: { AND: [scopeFor(user), { createdAt: { gte: since }, status: { not: "REJECTED" }, isApproximate: false, categoryId: { not: null } }] },
      select: {
        id: true,
        number: true,
        title: true,
        status: true,
        createdAt: true,
        reopenCount: true,
        categoryId: true,
        category: { select: { id: true, name: true, icon: true, color: true } },
        region: { select: { id: true, name: true } },
        location: { select: { latitude: true, longitude: true, address: true } },
        costs: { select: { quantity: true, unitPrice: true } },
      },
      orderBy: { createdAt: "asc" },
      take: 20_000,
    }),
    prisma.plannedWork.findMany({ where: { cancelledAt: null, endsAt: { gt: new Date() } } }),
  ])
  const kinds = Map.groupBy(reports, ({ categoryId }) => categoryId)
  return [...kinds.values()]
    .flatMap(group)
    .map(({ center, reports: rows }) => {
      const last = rows.at(-1)
      const plan = plans.find((plan) => distanceMeters(plan, center) <= plan.radius && (!plan.categoryId || plan.categoryId === last.categoryId))
      return {
        id: rows[0].id,
        category: last.category,
        region: last.region,
        address: last.location.address,
        ...center,
        times: rows.length + rows.reduce((sum, { reopenCount }) => sum + reopenCount, 0),
        everyDays: rows.length > 1 ? Math.max(1, Math.round((last.createdAt - rows[0].createdAt) / DAY / (rows.length - 1))) : null,
        firstAt: rows[0].createdAt,
        lastAt: last.createdAt,
        spent: sumOf(rows.flatMap(({ costs }) => costs)),
        plan: plan ? { id: plan.id, title: plan.title, startsAt: plan.startsAt } : null,
        reports: rows
          .toReversed()
          .slice(0, 12)
          .map(({ id, number, title, status, createdAt }) => ({ id, code: codeOf(number), title, status, createdAt })),
      }
    })
    .filter(({ times }) => times >= LEAST)
    .sort((a, b) => b.times - a.times || b.lastAt - a.lastAt)
    .slice(0, 100)
}

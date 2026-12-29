import { toCsv } from "../../lib/csv.js"
import prisma from "../../lib/prisma.js"
import { fromLocal, localTime } from "../../lib/time.js"
import { getSettings } from "../../services/settings.js"
import { scopeFor } from "../reports/reports.access.js"
import { sumOf, totalOf } from "../reports/reports.costs.js"
import { codeOf } from "../reports/reports.present.js"

/** The budget year that contains today. In Ethiopia it starts on Hamle 1, which is 8 July. */
const budgetYear = ({ month, day }) => {
  const now = localTime()
  const hasStarted = now.month > month || (now.month === month && now.dayOfMonth >= day)
  const year = hasStarted ? now.year : now.year - 1
  return { from: fromLocal(year, month, day), to: fromLocal(year + 1, month, day) }
}

const load = async (user, { from, to, regionId }) => {
  const year = budgetYear((await getSettings()).budgetStart)
  const period = { from: from ?? year.from, to: to ?? year.to, isBudgetYear: !from && !to }
  const rows = await prisma.reportCost.findMany({
    where: { createdAt: { gte: period.from, lt: period.to }, report: { AND: [scopeFor(user), regionId ? { regionId } : {}] } },
    include: {
      addedBy: { select: { username: true } },
      report: {
        select: {
          id: true,
          number: true,
          title: true,
          category: { select: { id: true, name: true } },
          region: { select: { id: true, name: true } },
        },
      },
    },
    orderBy: { createdAt: "asc" },
    take: 50_000,
  })
  return { period, rows }
}

const groupBy = (rows, pick, name) =>
  [...Map.groupBy(rows, (row) => pick(row)?.id ?? null)]
    .map(([id, group]) => ({ id, name: pick(group[0])?.name ?? name, total: sumOf(group), jobs: new Set(group.map(({ reportId }) => reportId)).size }))
    .sort((a, b) => b.total - a.total)

const monthOf = (date) => {
  const { year, month } = localTime(date)
  return `${year}-${String(month).padStart(2, "0")}`
}

const monthsBetween = (from, to) => {
  const months = []
  const end = monthOf(new Date(Math.min(to.getTime() - 1, Date.now())))
  let { year, month } = localTime(from)
  for (let i = 0; i < 36; i++) {
    const key = `${year}-${String(month).padStart(2, "0")}`
    months.push(key)
    if (key >= end) break
    month = month === 12 ? 1 : month + 1
    if (month === 1) year += 1
  }
  return months
}

export const costs = async (user, query) => {
  const { period, rows } = await load(user, query)
  const regions = await prisma.region.findMany({
    where: { ...(user.role !== "ADMIN" && { id: user.regionId ?? "" }), ...(query.regionId && { id: query.regionId }) },
    select: { id: true, name: true, budget: true },
    orderBy: { name: "asc" },
  })
  const spent = groupBy(rows, ({ report }) => report.region, "No area")
  const byRegion = [
    ...regions.map(({ id, name, budget }) => {
      const row = spent.find((item) => item.id === id)
      return { id, name, budget: budget === null ? null : Number(budget), total: row?.total ?? 0, jobs: row?.jobs ?? 0 }
    }),
    ...spent.filter(({ id }) => !regions.some((region) => region.id === id)).map((row) => ({ ...row, budget: null })),
  ].sort((a, b) => b.total - a.total)
  const jobs = groupBy(rows, ({ report }) => ({ id: report.id, name: report.title }), "")
  const byMonth = Map.groupBy(rows, ({ createdAt }) => monthOf(createdAt))
  return {
    ...period,
    total: sumOf(rows),
    jobs: jobs.length,
    average: jobs.length ? Math.round(sumOf(rows) / jobs.length) : 0,
    budget: byRegion.some(({ budget }) => budget !== null) ? byRegion.reduce((sum, { budget }) => sum + (budget ?? 0), 0) : null,
    kinds: Object.fromEntries(["MATERIAL", "LABOR", "TRANSPORT", "OTHER"].map((kind) => [kind, sumOf(rows.filter((row) => row.kind === kind))])),
    categories: groupBy(rows, ({ report }) => report.category, "No category"),
    regions: byRegion,
    months: monthsBetween(period.from, period.to).map((month) => ({ month, total: sumOf(byMonth.get(month) ?? []) })),
    largest: jobs.slice(0, 8).map(({ id, name, total }) => ({ id, code: codeOf(rows.find(({ reportId }) => reportId === id).report.number), title: name, total })),
  }
}

export const costsCsv = async (user, query) => {
  const { rows } = await load(user, query)
  return toCsv(
    [
      ["Date", (row) => row.createdAt],
      ["Report", (row) => codeOf(row.report.number)],
      ["Title", (row) => row.report.title],
      ["Category", (row) => row.report.category?.name],
      ["Region", (row) => row.report.region?.name],
      ["Kind", (row) => row.kind],
      ["Item", (row) => row.name],
      ["Quantity", (row) => Number(row.quantity)],
      ["Unit", (row) => row.unit],
      ["Unit price", (row) => Number(row.unitPrice)],
      ["Total", (row) => totalOf(row)],
      ["Added by", (row) => row.addedBy?.username],
    ],
    rows
  )
}

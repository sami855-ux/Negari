import { notFound } from "../../lib/errors.js"
import prisma from "../../lib/prisma.js"
import { record } from "../../services/activity.js"
import { person } from "../users/users.service.js"
import { move, target } from "./reports.move.js"

export const totalOf = ({ quantity, unitPrice }) => Math.round(Number(quantity) * Number(unitPrice) * 100) / 100
export const sumOf = (rows) => Math.round(rows.reduce((sum, row) => sum + totalOf(row), 0) * 100) / 100

export const listCosts = async (reportId) => {
  const rows = await prisma.reportCost.findMany({ where: { reportId }, include: { addedBy: { select: person } }, orderBy: { createdAt: "asc" } })
  return {
    costs: rows.map(({ reportId: _id, addedById: _by, ...row }) => ({
      ...row,
      quantity: Number(row.quantity),
      unitPrice: Number(row.unitPrice),
      total: totalOf(row),
    })),
    costTotal: sumOf(rows),
  }
}

export const addCost = async (id, input, user, can) => {
  await move(id, user, can, "cost", () => ({
    data: { updatedAt: new Date() },
    also: (db) => db.reportCost.create({ data: { ...input, reportId: id, addedById: user.id } }),
  }))
  return listCosts(id)
}

export const removeCost = async (id, costId, user, can) => {
  const cost = await prisma.reportCost.findFirst({ where: { id: costId, reportId: id } })
  if (!cost) throw notFound("This cost")
  const report = await move(id, user, can, "cost", () => {
    // Workers take back their own entries. Officers can correct every one.
    if (user.role === "WORKER" && cost.addedById !== user.id) throw notFound("This cost")
    return { data: { updatedAt: new Date() }, also: (db) => db.reportCost.delete({ where: { id: costId } }) }
  })
  if (cost.addedById !== user.id) await record(user, "COST_CHANGED", target(report), `Removed the cost "${cost.name}"`)
  return listCosts(id)
}

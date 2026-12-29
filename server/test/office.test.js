import assert from "node:assert/strict"
import { after, before, beforeEach, test } from "node:test"
import { form, makeUser, outbox, photo, prisma, request, reset, smsOutbox, square, startServer } from "./helpers.js"

const { answerLateAlerts, passOnWaiting, remindHeld, escalateOverdue } = await import("../src/modules/reports/reports.jobs.js")
const HOUR = 3_600_000
const DAY = 24 * HOUR

let server, admin, officer, second, worker, hana, samuel, region, roads, power
before(async () => (server = await startServer()))
after(() => server.stop())
beforeEach(async () => {
  await reset()
  region = await prisma.region.create({ data: { name: "Bole", polygon: square(38, 9) } })
  const other = await prisma.region.create({ data: { name: "Adama", polygon: square(45, 5) } })
  admin = await makeUser("admin", "ADMIN")
  officer = await makeUser("officer", "OFFICER", { regionId: region.id })
  second = await makeUser("second", "OFFICER", { regionId: other.id })
  worker = await makeUser("worker", "WORKER", { regionId: region.id })
  hana = await makeUser("hana")
  samuel = await makeUser("samuel")
  roads = await prisma.reportCategory.create({ data: { name: "Roads" } })
  power = await prisma.reportCategory.create({ data: { name: "Electricity" } })
  await prisma.systemSetting.create({ data: { key: "general", value: { triageEnabled: false } } })
})

const FIELDS = { title: "Deep pothole", description: "The hole is in the right lane.", latitude: 9.5, longitude: 38.5 }
const send = async (person, fields = {}) => {
  const response = await person.post("/reports", form({ ...FIELDS, categoryId: roads.id, ...fields }))
  assert.equal(response.status, 201, response.text)
  return response.data
}
const read = async (person, id) => (await person.get(`/reports/${id}`)).data
const step = async (person, id, name, body) => {
  const response = await person.post(`/reports/${id}/${name}`, body)
  assert.equal(response.status, 200, `${name}: ${response.text}`)
  return response.data
}
const toWorker = async (id) => {
  await step(officer, id, "verify", {})
  await step(officer, id, "assign", { workerId: worker.id })
  return step(worker, id, "start")
}
const titles = async (person) => (await person.get("/notifications")).data.map(({ title }) => title)

test("a category's own team gets its reports, everything else goes to the area", async () => {
  const lineman = await makeUser("lineman", "OFFICER")
  const made = await admin.post("/teams", { name: "Power crew", kind: "INTERNAL", categoryIds: [power.id], memberIds: [lineman.id], leadId: admin.id })
  assert.equal(made.status, 201, made.text)
  assert.deepEqual([made.data.categories[0].name, made.data.members[0].username], ["Electricity", "lineman"])
  const wire = await send(hana, { categoryId: power.id, title: "Loose wire" })
  const hole = await send(hana)
  assert.equal((await read(admin, wire.id)).officer.username, "lineman")
  assert.equal((await read(admin, wire.id)).team.name, "Power crew")
  assert.equal((await read(admin, hole.id)).officer.username, "officer")
  assert.equal((await lineman.get("/reports")).meta.total, 1)

  await step(officer, hole.id, "reassign", { teamId: made.data.id, note: "This is the transformer" })
  assert.equal((await read(lineman, hole.id)).officer.username, "lineman")
  assert.equal((await officer.post(`/reports/${hole.id}/reassign`, {})).status, 422)
  assert.equal((await admin.post("/teams", { name: "Nobody", kind: "PARTNER" })).status, 422)
  assert.equal((await admin.post("/teams", { name: "Wrong", kind: "INTERNAL", memberIds: [hana.id] })).status, 400)
  assert.equal(await prisma.team.count(), 1)
})

test("a partner answers through a private link", async () => {
  const { data: utility } = await admin.post("/teams", { name: "City Water", kind: "PARTNER", email: "desk@water.et", phone: "0911 000 111", categoryIds: [roads.id] })
  assert.equal(utility.phone, "+251911000111")
  const { id } = await send(hana, { isAnonymous: true })
  await samuel.post(`/reports/${id}/support`)
  const sent = await step(officer, id, "reassign", { teamId: utility.id, note: "The main pipe is yours" })
  const token = sent.partnerLink.split("/").at(-1)
  assert.equal(sent.partner.name, "City Water")
  assert.equal(outbox.at(-1).action.url, sent.partnerLink)
  assert.ok(smsOutbox.some(({ to, text }) => to === "+251911000111" && text.includes(token)))
  assert.doesNotMatch(JSON.stringify(await read(admin, id)), new RegExp(token))

  const open = (path = "", body) => request(body ? "POST" : "GET", `/partner/${token}${path}`, { body })
  const page = await open()
  assert.equal(page.data.title, "Deep pothole")
  assert.doesNotMatch(page.text, /hana|partnerToken/)
  assert.equal((await request("GET", `/partner/${"0".repeat(64)}`)).status, 404)

  const promisedAt = new Date(Date.now() + 2 * DAY).toISOString()
  const accepted = await open("/accept", { reference: "WO-7781", promisedAt })
  assert.deepEqual([accepted.data.status, accepted.data.reference], ["IN_PROGRESS", "WO-7781"])
  await open("/update", form({ note: "The new pipe arrived" }))
  assert.equal((await open("/complete", form({ note: "Pipe replaced" }))).error.code, "PHOTO_NEEDED")
  assert.equal((await open("/complete", form({ note: "Pipe replaced" }, [["images", await photo()]]))).data.status, "RESOLVED")
  const done = await read(hana, id)
  assert.deepEqual([done.status, done.partner.reference, done.actions], ["RESOLVED", "WO-7781", ["confirm", "reopen"]])
  assert.deepEqual(done.trail.map(({ type }) => type), ["REPORTED", "SENT_TO_PARTNER", "PARTNER_ACCEPTED", "PROGRESS", "RESOLVED"])
  assert.equal((await open("/update", form({ note: "Too late" }))).status, 409)
})

test("a partner can say no, and an own worker takes the link away", async () => {
  const { data: utility } = await admin.post("/teams", { name: "City Water", kind: "PARTNER", email: "desk@water.et" })
  const { id } = await send(hana)
  const first = (await step(officer, id, "reassign", { teamId: utility.id })).partnerLink.split("/").at(-1)
  assert.equal((await request("POST", `/partner/${first}/decline`, { body: { note: "This road is not ours" } })).status, 204)
  assert.equal((await request("GET", `/partner/${first}`)).status, 404)
  assert.ok((await titles(officer)).includes("City Water can't do this"))
  assert.doesNotMatch(JSON.stringify((await read(hana, id)).trail), /not ours/)

  const again = (await step(officer, id, "reassign", { teamId: utility.id })).partnerLink.split("/").at(-1)
  assert.equal((await admin.del(`/teams/${utility.id}`)).error.code, "HAS_OPEN_WORK")
  const given = await step(officer, id, "assign", { workerId: worker.id })
  assert.deepEqual([given.partner, given.team, given.worker.username], [null, null, "worker"])
  assert.equal((await request("GET", `/partner/${again}`)).status, 404)
})

test("a job on hold stops the clock and tells the resident why", async () => {
  const { id } = await send(hana)
  await toWorker(id)
  assert.equal((await worker.post(`/reports/${id}/hold`, { reason: "OTHER" })).status, 422)
  await step(worker, id, "hold", { reason: "PARTS", note: "The cover comes on Tuesday", until: new Date(Date.now() + DAY) })
  const held = await read(hana, id)
  assert.deepEqual([held.hold.reason, held.hold.note], ["PARTS", "The cover comes on Tuesday"])
  assert.deepEqual((await read(worker, id)).actions, ["resume", "hand-back", "cost"])
  assert.equal((await worker.post(`/reports/${id}/resolve`, form({ note: "Done" }, [["images", await photo()]]))).error.code, "STEP_CLOSED")

  const before = await prisma.report.findUnique({ where: { id } })
  await prisma.report.update({
    where: { id },
    data: { heldAt: new Date(Date.now() - 3 * DAY), dueAt: new Date(Date.now() - DAY), holdUntil: new Date(Date.now() - HOUR) },
  })
  assert.equal(await escalateOverdue(), 0)
  assert.equal((await read(officer, id)).isOverdue, false)
  assert.equal((await officer.get("/reports?held=true")).meta.total, 1)
  assert.equal((await officer.get("/stats/overview")).data.held, 1)
  assert.deepEqual([await remindHeld(), await remindHeld()], [1, 0])
  assert.ok((await titles(worker)).includes("Can this work go on?"))

  const resumed = await step(worker, id, "resume")
  assert.equal(resumed.hold, null)
  const added = new Date(resumed.dueAt) - Date.now()
  assert.ok(Math.abs(added - 2 * DAY) < 60_000, `due ${added}`)
  assert.ok(before.dueAt)
})

test("a worker can hand a job back with a reason", async () => {
  const { id } = await send(hana)
  await toWorker(id)
  assert.equal((await worker.post(`/reports/${id}/hand-back`, {})).status, 422)
  const gone = await step(worker, id, "hand-back", { note: "This needs a crane" })
  assert.deepEqual([gone.status, gone.worker, gone.actions], ["VERIFIED", undefined, []])
  assert.equal((await worker.get("/reports")).meta.total, 0)
  assert.ok((await titles(officer)).includes("worker can't do this"))
  assert.doesNotMatch(JSON.stringify((await read(hana, id)).trail), /crane/)
})

test("two reports about one problem become one, and everyone hears about it", async () => {
  const first = await send(hana)
  const later = await send(samuel, { latitude: 9.5003, isUrgent: true })
  const similar = (await read(officer, later.id)).similar
  assert.deepEqual(similar.map(({ id }) => id), [first.id])
  await step(officer, first.id, "verify", {})
  const joined = await step(officer, later.id, "merge", { reportId: first.id })
  assert.deepEqual([joined.id, joined.joinedCount, joined.supportCount, joined.severity], [first.id, 1, 1, "CRITICAL"])
  assert.equal((await officer.get("/reports")).meta.total, 1)
  assert.equal((await samuel.get("/reports")).meta.total, 1)
  assert.equal((await officer.get("/stats/overview")).data.received, 1)
  assert.equal((await officer.post(`/reports/${first.id}/merge`, { reportId: later.id })).error.code, "STEP_CLOSED")
  assert.equal((await request("GET", "/public/reports")).data.length, 1)

  await step(officer, first.id, "assign", { workerId: worker.id })
  await step(worker, first.id, "start")
  await step(worker, first.id, "resolve", form({ note: "Filled and rolled" }, [["images", await photo()]]))
  const mine = await read(samuel, later.id)
  assert.deepEqual([mine.status, mine.joinedTo.code, mine.resolutionImages.length, mine.actions], ["RESOLVED", first.code, 1, ["confirm", "reopen"]])
  assert.ok(mine.trail.some(({ type }) => type === "RESOLVED"))
  assert.ok((await titles(samuel)).includes("Your report is fixed"))
  assert.equal((await titles(samuel)).filter((title) => title === "Fixed near you").length, 0)

  await step(samuel, later.id, "reopen", { note: "The edge broke off again" })
  assert.deepEqual([(await read(hana, first.id)).status, (await read(samuel, later.id)).status], ["VERIFIED", "VERIFIED"])
  assert.equal((await admin.del(`/reports/${first.id}`)).status, 403)
  const apart = await step(officer, later.id, "separate")
  assert.deepEqual([apart.status, apart.joinedTo, apart.resolutionImages], ["PENDING", null, []])
  assert.equal((await officer.get("/reports")).meta.total, 2)
})

test("supporters hear when a problem near them is fixed", async () => {
  const { id } = await send(hana)
  await toWorker(id)
  await samuel.put(`/reports/${id}/support`)
  await step(worker, id, "resolve", form({ note: "Filled and rolled" }, [["images", await photo()]]))
  assert.ok((await titles(samuel)).includes("Fixed near you"))
})

test("a colleague stands in while an officer is away", async () => {
  const early = await send(hana)
  const away = await officer.put("/me/away", { until: new Date(Date.now() + 3 * DAY), deputyId: second.id })
  assert.equal(away.data.away.deputy.username, "second")
  assert.deepEqual((await second.get("/auth/me")).data.standsInFor.map(({ username }) => username), ["officer"])
  assert.equal((await second.get("/reports")).meta.total, 1)
  await step(second, early.id, "verify", {})
  const fresh = await send(hana)
  assert.equal((await read(admin, fresh.id)).officer.username, "second")
  await hana.post(`/reports/${early.id}/comments`, { body: "It got deeper" })
  assert.ok((await titles(second)).includes("hana commented"))

  await officer.del("/me/away")
  assert.equal((await second.get("/reports")).meta.total, 1)
  assert.equal((await officer.put("/me/away", { deputyId: officer.id })).error.code, "BAD_DEPUTY")
  assert.equal((await hana.put("/me/away", {})).status, 403)
  await prisma.report.update({ where: { id: fresh.id }, data: { assignedToWorkerId: worker.id, assignedToId: officer.id, status: "VERIFIED" } })
  await worker.put("/me/away", { until: new Date(Date.now() + DAY) })
  assert.ok((await titles(officer)).includes("worker is away"))
  assert.ok((await officer.get("/users/workers")).data[0].away)
})

test("a report nobody opens goes to a colleague, then to the administrators", async () => {
  const colleague = await makeUser("colleague", "OFFICER", { regionId: region.id })
  const { id } = await send(hana)
  const holder = (await read(admin, id)).officer.username
  const late = () => prisma.report.update({ where: { id }, data: { handedAt: new Date(Date.now() - 25 * HOUR) } })
  assert.equal(await passOnWaiting(), 0)
  await late()
  assert.equal(await passOnWaiting(), 1)
  const passed = await read(admin, id)
  assert.notEqual(passed.officer.username, holder)
  assert.equal(passed.escalationLevel, 1)
  assert.ok((await titles(passed.officer.username === "officer" ? officer : colleague)).includes("Passed on to you"))
  await late()
  await passOnWaiting()
  assert.ok((await titles(admin)).includes("A report is still waiting"))
  await late()
  assert.equal(await passOnWaiting(), 0)
  assert.equal((await read(hana, id)).trail.length, 1)
})

test("an emergency reaches whoever is on call, and more people if nobody answers", async () => {
  await prisma.user.update({ where: { id: second.id }, data: { phone: "+251911222333" } })
  const everyDay = [0, 1, 2, 3, 4, 5, 6]
  const shift = await admin.post("/shifts", { userId: second.id, regionId: region.id, days: everyDay, startsAt: 0, endsAt: 1439 })
  assert.deepEqual([shift.status, shift.data.isNow, shift.data.user.hasPhone], [201, true, true])
  assert.equal((await admin.post("/shifts", { userId: worker.id, days: [1], startsAt: 0, endsAt: 60 })).status, 400)

  const { id, severity } = await send(hana, { isUrgent: true, title: "Wire on the ground" })
  assert.equal(severity, "CRITICAL")
  assert.deepEqual((await second.get("/reports/alerts")).data.map((alert) => alert.id), [id])
  assert.equal((await officer.get("/reports/alerts")).data.length, 0)
  assert.match(smsOutbox.at(-1).text, /Wire on the ground/)

  assert.equal(await answerLateAlerts(), 0)
  await prisma.report.update({ where: { id }, data: { alertedAt: new Date(Date.now() - 11 * 60_000) } })
  assert.equal(await answerLateAlerts(), 1)
  assert.deepEqual([(await officer.get("/reports/alerts")).data[0].isRaised, (await admin.get("/reports/alerts")).data.length], [true, 1])

  const answered = await step(second, id, "answer-alert")
  assert.deepEqual([answered.officer.username, answered.alert.answeredBy.username], ["second", "second"])
  for (const person of [officer, second, admin]) assert.equal((await person.get("/reports/alerts")).data.length, 0)
  assert.ok((await titles(hana)).includes("Someone is on it"))
  assert.equal(await answerLateAlerts(), 0)
})

test("without anyone on call, the officers of the area hear the alert", async () => {
  const { id } = await send(hana, { isUrgent: true })
  assert.equal((await officer.get("/reports/alerts")).data.length, 1)
  await step(officer, id, "verify", {})
  assert.equal((await officer.get("/reports/alerts")).data.length, 0)
})

test("an administrator can answer every alert they see", async () => {
  const { id } = await send(hana, { isUrgent: true })
  assert.equal((await admin.get("/reports/alerts")).data[0].id, id)
  const answered = await step(admin, id, "answer-alert")
  assert.equal(answered.alert.answeredBy.username, "admin")
  assert.equal((await admin.get("/reports/alerts")).data.length, 0)
})

test("proof shows if the photo was taken at the place and after the work began", async () => {
  const { id } = await send(hana)
  await toWorker(id)
  await step(worker, id, "resolve", form({ note: "Filled and rolled", latitude: 9.5005, longitude: 38.5, accuracy: 20 }, [["images", await photo()]]))
  const seen = await read(officer, id)
  assert.deepEqual([seen.proof.place, seen.proof.source], ["AT", "PHONE"])
  assert.deepEqual((await read(hana, id)).proof, { place: "AT" })

  await step(officer, id, "reopen", { note: "Look again" })
  assert.equal((await read(officer, id)).proof, null)
  await step(worker, id, "start")
  const tagged = await photo({ latitude: 9.6, longitude: 38.5, taken: "2020:01:01 08:00:00" })
  await step(worker, id, "resolve", form({ note: "Filled and rolled", latitude: 9.5, longitude: 38.5 }, [["images", tagged]]))
  const far = (await read(officer, id)).proof
  assert.deepEqual([far.place, far.source, far.isOld, Math.round(far.distance / 1000)], ["FAR", "PHOTO", true, 11])
  assert.equal((await read(hana, id)).proof, null)
})

test("proof can be required", async () => {
  await admin.patch("/settings", { requireProofPlace: true })
  const { id } = await send(hana)
  await toWorker(id)
  const without = await worker.post(`/reports/${id}/resolve`, form({ note: "Filled and rolled" }, [["images", await photo()]]))
  assert.equal(without.error.code, "PLACE_NEEDED")
  await step(worker, id, "resolve", form({ note: "Filled and rolled", latitude: 9.5, longitude: 38.5 }, [["images", await photo()]]))
})

test("places that break again and again stand out", async () => {
  for (const [index, person] of [hana, samuel, hana].entries()) await send(person, { latitude: 9.5 + index * 0.0001 })
  await send(hana, { latitude: 9.6 })
  await send(hana, { categoryId: power.id })
  const spots = (await officer.get("/stats/trouble-spots")).data
  assert.deepEqual([spots.length, spots[0].times, spots[0].category.name, spots[0].plan], [1, 3, "Roads", null])
  assert.equal((await second.get("/stats/trouble-spots")).data.length, 0)
  await officer.post("/plans", { ...plan(), title: "New road surface", categoryId: roads.id })
  assert.equal((await officer.get("/stats/trouble-spots")).data[0].plan.title, "New road surface")
})

const plan = (extra = {}) => ({
  title: "Water is off",
  latitude: 9.5,
  longitude: 38.5,
  radius: 500,
  startsAt: new Date(Date.now() + DAY),
  endsAt: new Date(Date.now() + 2 * DAY),
  ...extra,
})

test("planned work is public and reaches the residents of the area", async () => {
  await samuel.patch("/me", { regionId: region.id })
  assert.equal((await hana.post("/plans", plan())).status, 403)
  assert.equal((await officer.post("/plans", plan({ endsAt: new Date(Date.now() + HOUR) }))).error.code, "BAD_TIMES")
  const made = await officer.post("/plans", plan())
  assert.deepEqual([made.status, made.data.told, made.data.state, made.data.region.name], [201, 1, "PLANNED", "Bole"])
  assert.match((await samuel.get("/notifications")).data[0].title, /^Planned work: /)
  const at = async (latitude) => (await request("GET", `/public/plans?latitude=${latitude}&longitude=38.5`)).data.length
  assert.deepEqual([await at(9.501), await at(9.52)], [1, 0])
  assert.equal((await second.patch(`/plans/${made.data.id}`, { title: "Mine now" })).status, 403)

  await officer.patch(`/plans/${made.data.id}`, { startsAt: new Date(Date.now() + 1.5 * DAY) })
  assert.equal((await titles(samuel))[0], "Planned work has a new time")
  assert.equal((await officer.post(`/plans/${made.data.id}/cancel`)).data.state, "CANCELLED")
  assert.equal((await titles(samuel))[0], "Planned work is cancelled")
  assert.equal((await hana.get("/plans")).meta.total, 0)
  assert.equal((await hana.get("/plans?state=past")).meta.total, 1)
})

test("costs add up per job, per category and against the budget", async () => {
  await admin.patch(`/regions/${region.id}`, { budget: 10_000 })
  const { id } = await send(hana)
  await toWorker(id)
  await step(worker, id, "costs", { kind: "MATERIAL", name: "Asphalt", quantity: 2.5, unit: "bags", unitPrice: 1200 })
  const { costs, costTotal } = await step(officer, id, "costs", { kind: "LABOR", name: "Two people, one day", unitPrice: 1500.5 })
  assert.deepEqual([costs.length, costTotal, costs[0].total], [2, 4500.5, 3000])
  assert.equal((await read(hana, id)).costTotal, undefined)
  assert.equal((await worker.del(`/reports/${id}/costs/${costs[1].id}`)).status, 404)
  assert.equal((await hana.post(`/reports/${id}/costs`, { kind: "LABOR", name: "Mine", unitPrice: 1 })).status, 409)

  const { data } = await officer.get("/stats/costs")
  assert.deepEqual([data.total, data.jobs, data.budget, data.kinds.MATERIAL, data.categories[0].name], [4500.5, 1, 10_000, 3000, "Roads"])
  assert.deepEqual([data.regions[0].total, data.isBudgetYear, data.months.at(-1).total], [4500.5, true, 4500.5])
  assert.equal((await second.get("/stats/costs")).data.total, 0)
  assert.match((await admin.get("/stats/costs.csv")).text, /Asphalt/)
  assert.equal((await worker.del(`/reports/${id}/costs/${costs[0].id}`)).data.costTotal, 1500.5)
})

test("an approximate place can be corrected", async () => {
  const { id } = await send(hana)
  await prisma.report.update({ where: { id }, data: { isApproximate: true, regionId: null } })
  const { status, data } = await officer.patch(`/reports/${id}`, { latitude: 9.7, longitude: 38.6, address: "Behind the school" })
  assert.equal(status, 200)
  assert.deepEqual([data.isApproximate, data.location.latitude, data.location.address, data.region.name], [false, 9.7, "Behind the school", "Bole"])
})

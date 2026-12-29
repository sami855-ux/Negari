import assert from "node:assert/strict"
import { readdir } from "node:fs/promises"
import { after, before, beforeEach, test } from "node:test"
import { form, makeUser, openFile, photo, prisma, request, reset, square, startServer, waitFor } from "./helpers.js"

let server, admin, officer, stranger, worker, hana, samuel, region, roads
const { byRules } = await import("../src/services/triage.js")
const { escalateOverdue } = await import("../src/modules/reports/reports.jobs.js")

before(async () => (server = await startServer()))
after(() => server.stop())
beforeEach(async () => {
  await reset()
  region = await prisma.region.create({ data: { name: "Bole", polygon: square(38, 9) } })
  const other = await prisma.region.create({ data: { name: "Adama", polygon: square(45, 5) } })
  admin = await makeUser("admin", "ADMIN")
  officer = await makeUser("officer", "OFFICER", { regionId: region.id })
  stranger = await makeUser("stranger", "OFFICER", { regionId: other.id })
  worker = await makeUser("worker", "WORKER", { regionId: region.id })
  hana = await makeUser("hana")
  samuel = await makeUser("samuel")
  roads = await prisma.reportCategory.create({ data: { name: "Roads" } })
})

const send = async (person, fields = {}, files = []) => {
  const response = await person.post(
    "/reports",
    form({ title: "Deep pothole", description: "The hole is in the right lane.", latitude: 9.5, longitude: 38.5, categoryId: roads.id, ...fields }, files)
  )
  assert.equal(response.status, 201, response.text)
  return response.data
}
const read = async (person, id) => (await person.get(`/reports/${id}`)).data
const step = async (person, id, name, body) => {
  const response = await person.post(`/reports/${id}/${name}`, body)
  assert.equal(response.status, 200, `${name}: ${response.text}`)
  return response.data
}
const proof = async (note = "Filled and rolled") => form({ note }, [["images", await photo()]])
const untilSorted = (id) => waitFor(async () => (await prisma.report.findUnique({ where: { id } })).triage)

test("a report goes the whole way from sent to confirmed", async () => {
  const { id, code } = await send(hana, {}, [["images", await photo()]])
  assert.match(code, /^NG-\d{5}$/)
  await untilSorted(id)
  assert.deepEqual((await read(officer, id)).actions, ["verify", "request-info", "reject", "reassign", "merge", "edit"])

  await step(officer, id, "request-info", { note: "Which lane is it?" })
  assert.deepEqual((await read(hana, id)).actions, ["provide-info"])
  await step(hana, id, "provide-info", form({ note: "The right one" }))
  await step(officer, id, "verify", {})
  await step(officer, id, "assign", { workerId: worker.id })
  await step(worker, id, "start")
  await step(worker, id, "progress", form({ note: "Waiting for asphalt" }))

  const bare = await worker.post(`/reports/${id}/resolve`, form({ note: "Done" }))
  assert.equal(bare.error.code, "PHOTO_NEEDED")
  await step(worker, id, "resolve", await proof())
  const done = await read(hana, id)
  assert.equal(done.resolutionImages.length, 1)
  assert.deepEqual(done.actions, ["confirm", "reopen"])

  await step(hana, id, "confirm", { rating: 5, comment: "Great" })
  const final = await read(hana, id)
  assert.equal(final.feedback.rating, 5)
  assert.deepEqual(final.actions, [])
  assert.deepEqual(
    final.trail.map(({ type }) => type),
    ["REPORTED", "INFO_REQUESTED", "INFO_PROVIDED", "VERIFIED", "ASSIGNED", "STARTED", "PROGRESS", "RESOLVED", "CONFIRMED"]
  )
  const titles = (await hana.get("/notifications")).data.map(({ title }) => title)
  for (const title of ["Your report is verified", "Work has started", "Your report is fixed"]) assert.ok(titles.includes(title), title)
})

test("each step is only open to the right person at the right time", async () => {
  const { id } = await send(hana)
  for (const [person, name, body, status] of [
    [hana, "verify", {}, 409],
    [samuel, "verify", {}, 404],
    [worker, "start", undefined, 404],
    [stranger, "verify", {}, 404],
    [officer, "assign", { workerId: worker.id }, 409],
    [officer, "resolve", form({ note: "Done" }), 409],
    [hana, "confirm", { rating: 5 }, 409],
  ]) {
    assert.equal((await person.post(`/reports/${id}/${name}`, body)).status, status, `${person.username} ${name}`)
  }
  await step(officer, id, "verify", {})
  assert.equal((await officer.post(`/reports/${id}/assign`, { workerId: samuel.id })).status, 404)
  assert.equal((await samuel.post(`/reports/${id}/confirm`, { rating: 1 })).status, 409)
})

test("two officers pressing at once don't both win", async () => {
  const { id } = await send(hana)
  const results = await Promise.all([officer.post(`/reports/${id}/verify`, {}), admin.post(`/reports/${id}/reject`, { note: "Duplicate" })])
  assert.deepEqual(results.map(({ status }) => status).sort(), [200, 409])
})

test("an anonymous reporter stays hidden from everyone else", async () => {
  const { id } = await send(hana, { isAnonymous: true })
  await step(officer, id, "verify", {})
  await step(officer, id, "assign", { workerId: worker.id })
  await hana.post(`/reports/${id}/comments`, { body: "It is by the gate" })
  await officer.post(`/reports/${id}/comments`, { body: "Thank you" })
  for (const person of [officer, admin, worker, samuel]) {
    for (const path of [`/reports/${id}`, `/reports/${id}/comments`, "/reports", "/reports/feed", "/notifications", "/users/contacts?q=hana"]) {
      const { text } = await person.get(path)
      if (person === admin && path.startsWith("/users")) continue
      assert.equal(text.includes(hana.id) || /"hana/.test(text), false, `${person.username} ${path}`)
    }
  }
  for (const path of ["/reports/export.csv", "/activity"]) assert.doesNotMatch((await admin.get(path)).text, /hana/, path)
  const profile = (await admin.get(`/users/${hana.id}`)).data
  assert.deepEqual(profile.reports, [])
  assert.equal((await read(hana, id)).reporter.username, "hana")
})

test("sorting suggests, but keeps what the resident chose", async () => {
  const waste = await prisma.reportCategory.create({ data: { name: "Waste" } })
  const chosen = await send(hana, { categoryId: waste.id, isUrgent: true })
  await untilSorted(chosen.id)
  const kept = await read(officer, chosen.id)
  assert.deepEqual([kept.category.name, kept.severity, kept.triage.category], ["Waste", "CRITICAL", "Roads"])
  const open = await send(hana, { categoryId: undefined, title: "Fire near the road", description: "An exposed wire set the asphalt on fire" })
  await untilSorted(open.id)
  const sorted = await read(officer, open.id)
  assert.deepEqual([sorted.category.name, sorted.severity], ["Roads", "CRITICAL"])
  assert.equal((await read(hana, open.id)).triage, undefined)
})

test("word rules read Amharic and notice advertising", () => {
  const categories = [{ name: "Roads" }, { name: "Water and drainage" }]
  assert.equal(byRules({ title: "ቧንቧ", description: "ውሃ በመንገድ ላይ ይፈሳል ፍሳሽ", categories }).category, "Water and drainage")
  assert.ok(byRules({ title: "Free money", description: "Click here http://a.example buy now", categories }).spam >= 0.8)
  assert.equal(byRules({ title: "Broken bench", description: "One leg is missing", categories }).spam, 0)
})

test("a new report goes to the area's least busy officer, or the nearest one", async () => {
  const second = await makeUser("second", "OFFICER", { regionId: region.id })
  await send(hana)
  await send(hana)
  const rows = await prisma.report.findMany({ select: { assignedToId: true } })
  assert.deepEqual(rows.map(({ assignedToId }) => assignedToId).sort(), [officer.id, second.id].sort())
  const outside = await send(hana, { latitude: 5.5, longitude: 44 })
  const row = await prisma.report.findUnique({ where: { id: outside.id } })
  assert.deepEqual([row.regionId, row.assignedToId], [null, stranger.id])
})

test("officers only see their own area", async () => {
  await send(hana)
  assert.equal((await officer.get("/reports")).meta.total, 1)
  assert.equal((await stranger.get("/reports")).meta.total, 0)
  assert.equal((await officer.get("/stats/overview")).data.received, 1)
  assert.equal((await stranger.get("/stats/overview")).data.received, 0)
  assert.equal((await stranger.get("/reports/export.csv")).text.trim().split("\n").length, 1)
})

test("neighbors can find and support an open report", async () => {
  const { id } = await send(hana)
  const near = "/reports/nearby?latitude=9.5002&longitude=38.5002"
  assert.equal((await samuel.get(near)).data.length, 0)
  await step(officer, id, "verify", {})
  const [found] = (await samuel.get(near)).data
  assert.equal(found.id, id)
  assert.equal(found.reporter, undefined)
  assert.equal((await samuel.get("/reports/nearby?latitude=9.6&longitude=38.5")).data.length, 0)
  await samuel.put(`/reports/${id}/support`)
  assert.equal((await samuel.put(`/reports/${id}/support`)).data.supportCount, 1)
  assert.equal((await hana.put(`/reports/${id}/support`)).status, 409)
  assert.equal((await samuel.del(`/reports/${id}/support`)).data.supportCount, 0)
})

test("a report that isn't really fixed can be reopened, with a time limit", async () => {
  const { id } = await send(hana)
  await step(officer, id, "verify", {})
  await step(officer, id, "assign", { workerId: worker.id })
  await step(worker, id, "start")
  await step(worker, id, "resolve", await proof())
  const reopened = await step(hana, id, "reopen", { note: "It broke again" })
  assert.deepEqual([reopened.status, reopened.reopenCount, reopened.worker.username], ["VERIFIED", 1, "worker"])
  await step(worker, id, "start")
  await step(worker, id, "resolve", await proof())
  await prisma.report.update({ where: { id }, data: { resolvedAt: new Date(Date.now() - 15 * 86_400_000) } })
  assert.equal((await hana.post(`/reports/${id}/reopen`, { note: "Too late" })).status, 409)
})

test("late reports are raised once", async () => {
  const { id } = await send(hana)
  await untilSorted(id)
  await prisma.report.update({ where: { id }, data: { dueAt: new Date(Date.now() - 1000) } })
  assert.equal(await escalateOverdue(), 1)
  assert.equal(await escalateOverdue(), 0)
  assert.equal((await admin.get("/notifications")).data[0].type, "OVERDUE")
  assert.equal((await officer.get("/reports?overdue=true")).meta.total, 1)
})

test("internal notes stay with the staff", async () => {
  const { id } = await send(hana)
  await officer.post(`/reports/${id}/comments`, { body: "Needs the big truck", isInternal: true })
  await officer.post(`/reports/${id}/comments`, { body: "We are on it" })
  assert.deepEqual((await hana.get(`/reports/${id}/comments`)).data.map(({ body }) => body), ["We are on it"])
  assert.equal((await officer.get(`/reports/${id}/comments`)).data.length, 2)
  assert.equal((await samuel.get(`/reports/${id}/comments`)).status, 404)
})

test("photos lose their hidden location, and other files are refused", async () => {
  const { images } = await send(hana, {}, [["images", await photo(true)]])
  const file = await openFile(server, images[0])
  assert.equal(file.status, 200)
  const bytes = Buffer.from(await file.arrayBuffer())
  assert.equal(bytes.includes("SecretPhone"), false)
  const fake = form({ title: "Deep pothole", description: "The hole is deep.", latitude: 9.5, longitude: 38.5 }, [
    ["images", new Blob(["<script>alert(1)</script>"], { type: "image/jpeg" })],
  ])
  const refused = await hana.post("/reports", fake)
  assert.equal(refused.status, 400, refused.text)
})

test("a video loses its hidden place too, and a fake one is refused", async () => {
  const box = (type, ...parts) => {
    const body = Buffer.concat(parts.map((part) => Buffer.from(part, "latin1")))
    const head = Buffer.alloc(8)
    head.writeUInt32BE(body.length + 8)
    head.write(type, 4, "latin1")
    return Buffer.concat([head, body])
  }
  const place = box("udta", box("\u00a9xyz", "+09.0123+038.7654/"))
  const film = Buffer.concat([box("ftyp", "mp42"), box("moov", box("mvhd", "length"), place, box("trak", box("tkhd", "track"), place)), box("mdat", "pictures")])
  const { video } = await send(hana, {}, [["video", new Blob([film], { type: "video/mp4" })]])
  const file = await openFile(server, video)
  assert.equal(file.headers.get("content-type"), "video/mp4")
  const bytes = Buffer.from(await file.arrayBuffer())
  assert.equal(bytes.length, film.length)
  assert.equal(bytes.includes("+09.0123"), false)
  for (const part of ["mvhd", "track", "pictures"]) assert.ok(bytes.includes(part), part)
  const fields = { title: "Deep pothole", description: "The hole is in the right lane.", latitude: 9.5, longitude: 38.5 }
  const fake = await hana.post("/reports", form(fields, [["video", new Blob(["<script>alert(1)</script>"], { type: "video/mp4" })]]))
  assert.equal(fake.error.code, "BAD_VIDEO")
})

test("bad input gets a clear answer", async () => {
  const response = await hana.post("/reports", form({ title: "Hi", description: "short", latitude: 200, longitude: 38 }))
  assert.equal(response.status, 422)
  assert.deepEqual(Object.keys(response.error.fields).sort(), ["description", "latitude", "title"])
  assert.equal((await hana.get("/reports/not-an-id")).status, 422)
})

test("anyone can follow a report by its code without seeing private parts", async () => {
  const { id, code } = await send(hana)
  const track = () => request("GET", `/public/track/${code.toLowerCase()}`)
  assert.equal((await track()).data.title, null)
  await step(officer, id, "verify", {})
  const open = await track()
  assert.equal(open.data.title, "Deep pothole")
  assert.doesNotMatch(open.text, /hana|officer"|right lane/)
  assert.equal((await request("GET", "/public/track/NG-99999")).status, 404)
  const [pin] = (await request("GET", "/public/reports")).data
  assert.deepEqual([pin.latitude, pin.id], [9.5, undefined])
})

test("feedback: whole stars, scoped, and answered", async () => {
  const { id } = await send(hana, { isAnonymous: true })
  await step(officer, id, "verify", {})
  await step(officer, id, "assign", { workerId: worker.id })
  await step(worker, id, "start")
  await step(worker, id, "resolve", await proof())
  assert.equal((await hana.post(`/reports/${id}/confirm`, { rating: 4.5 })).status, 422)
  await step(hana, id, "confirm", { rating: 4 })
  const list = await officer.get("/feedback")
  assert.deepEqual([list.meta.average, list.data[0].from], [4, null])
  assert.equal((await stranger.get("/feedback")).meta.total, 0)
  assert.equal((await stranger.post(`/feedback/${list.data[0].id}/reply`, { reply: "Hello" })).status, 404)
  await officer.post(`/feedback/${list.data[0].id}/reply`, { reply: "Thank you" })
  assert.equal((await read(hana, id)).feedback.reply, "Thank you")
})

test("reports can be withdrawn early, and open work blocks removing staff", async () => {
  const { id } = await send(hana)
  assert.equal((await admin.del(`/users/${officer.id}`)).error.code, "HAS_OPEN_WORK")
  assert.equal((await samuel.del(`/reports/${id}`)).status, 404)
  assert.equal((await hana.del(`/reports/${id}`)).status, 204)
  assert.equal(await prisma.location.count(), 0)
  assert.equal((await admin.del(`/users/${officer.id}`)).status, 204)
})

test("photos go offline with their report, and refused ones are not kept", async () => {
  const { id, images } = await send(hana, {}, [["images", await photo()]])
  assert.equal((await openFile(server, images[0])).status, 200)
  await step(officer, id, "verify", {})
  await step(officer, id, "assign", { workerId: worker.id })
  const stored = async () => (await readdir("uploads/proof").catch(() => [])).length
  const before = await stored()
  assert.equal((await worker.post(`/reports/${id}/resolve`, await proof())).error.code, "STEP_CLOSED")
  await waitFor(async () => (await stored()) === before)
  assert.equal((await admin.del(`/reports/${id}`)).status, 204)
  await waitFor(async () => (await openFile(server, images[0])).status === 404)
})

test("people read notifications in their own language", async () => {
  await prisma.user.update({ where: { id: hana.id }, data: { locale: "am" } })
  const { id } = await send(hana)
  await send(samuel)
  await step(officer, id, "verify", {})
  const [notice] = (await hana.get("/notifications")).data
  assert.equal(notice.title, "ሪፖርትዎ ተረጋግጧል")
  assert.match(notice.message, /"Deep pothole" ተረጋግጦ/)
  assert.ok((await officer.get("/notifications")).data.some(({ title }) => title === "New report"))
})

test("five photos fit in a report, six don't", async () => {
  const image = await photo()
  const photos = (count) => Array.from({ length: count }, () => ["images", image])
  assert.equal((await send(hana, {}, photos(5))).images.length, 5)
  const fields = { title: "Deep pothole", description: "The hole is in the right lane.", latitude: 9.5, longitude: 38.5 }
  assert.equal((await hana.post("/reports", form(fields, photos(6)))).status, 413)
})

test("a request that arrives twice only counts once", async () => {
  const again = (person, path, body, key) => request("POST", path, { body, token: person.token, headers: { "idempotency-key": key } })
  const fields = { title: "Deep pothole", description: "The hole is in the right lane.", latitude: 9.5, longitude: 38.5 }
  const first = await again(hana, "/reports", form(fields), "phone-key-1")
  const second = await again(hana, "/reports", form(fields), "phone-key-1")
  assert.deepEqual([first.status, second.status, second.data.id], [201, 201, first.data.id])
  assert.equal(await prisma.report.count(), 1)

  const other = await again(samuel, "/reports", form(fields), "phone-key-1")
  assert.notEqual(other.data.id, first.data.id)

  const short = await again(hana, "/reports", form({ ...fields, title: "No" }), "phone-key-2")
  const fixed = await again(hana, "/reports", form(fields), "phone-key-2")
  assert.deepEqual([short.status, fixed.status], [422, 201])

  await prisma.sentRequest.create({ data: { id: `${hana.id}:phone-key-3` } })
  assert.equal((await again(hana, "/reports", form(fields), "phone-key-3")).error.code, "STILL_SENDING")
  await prisma.sentRequest.update({ where: { id: `${hana.id}:phone-key-3` }, data: { createdAt: new Date(Date.now() - 3_600_000) } })
  assert.equal((await again(hana, "/reports", form(fields), "phone-key-3")).status, 201)
})

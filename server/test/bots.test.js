import assert from "node:assert/strict"
import http from "node:http"
import { after, before, beforeEach, test } from "node:test"
import { PASSWORD, makeUser, mobile, photo, prisma, request, reset, smsOutbox, square, startServer } from "./helpers.js"

const { default: env } = await import("../src/config/env.js")
const { telegramSecret } = await import("../src/modules/bots/telegram.js")
const { toPhone } = await import("../src/lib/phone.js")

const SECRET = "a-long-secret-for-the-gateway"
const NUMBER = "+251911223344"
let server, telegram, officer, worker, region
const said = []

before(async () => {
  server = await startServer()
  const picture = Buffer.from(await (await photo()).arrayBuffer())
  telegram = http.createServer(async (req, res) => {
    if (req.url.startsWith("/file/")) return res.end(picture)
    const chunks = []
    for await (const chunk of req) chunks.push(chunk)
    const body = JSON.parse(Buffer.concat(chunks).toString() || "{}")
    if (req.url.endsWith("/sendMessage")) said.push(body)
    res.end(JSON.stringify({ ok: true, result: req.url.endsWith("/getFile") ? { file_path: "photos/1.jpg", file_size: picture.length } : {} }))
  })
  await new Promise((resolve) => telegram.listen(0, "127.0.0.1", resolve))
  Object.assign(env, { SMS_WEBHOOK_SECRET: SECRET, TELEGRAM_BOT_TOKEN: "123:abc", TELEGRAM_API_URL: `http://127.0.0.1:${telegram.address().port}` })
  env.has.telegram = true
})
after(async () => {
  telegram.close()
  await server.stop()
})
beforeEach(async () => {
  await reset()
  said.length = 0
  region = await prisma.region.create({ data: { name: "Bole", polygon: square(38, 9) } })
  await prisma.region.create({ data: { name: "Adama", polygon: square(45, 5) } })
  officer = await makeUser("officer", "OFFICER", { regionId: region.id })
  worker = await makeUser("worker", "WORKER", { regionId: region.id })
  await prisma.reportCategory.create({ data: { name: "Roads" } })
})

let count = 0
const sms = async (text, { from = "0911223344", id = `m${++count}`, secret = SECRET } = {}) => {
  const response = await request("POST", `/bots/sms/${secret}`, { body: { from, text, id } })
  assert.equal(response.status, 200, response.text)
  return smsOutbox.at(-1)?.text
}
const write = async (message, { id = ++count, secret = telegramSecret() } = {}) => {
  const body = { update_id: id, message: { from: { id: 77, first_name: "Abel", language_code: "en" }, chat: { id: 77, type: "private" }, ...message } }
  const response = await request("POST", "/bots/telegram", { body, headers: { "x-telegram-bot-api-secret-token": secret } })
  return { status: response.status, ...said.at(-1) }
}
const step = async (person, id, name, body) => {
  const response = await person.post(`/reports/${id}/${name}`, body)
  assert.equal(response.status, 200, `${name}: ${response.text}`)
  return response.data
}
const fix = async (id) => {
  await step(officer, id, "verify", {})
  const data = new FormData()
  data.append("note", "Filled and rolled")
  await step(officer, id, "resolve", data)
}

test("phone numbers are read the way people write them", () => {
  for (const text of ["0911 22 33 44", "911223344", "251911223344", "+251 911 22 33 44", "00251911223344"]) assert.equal(toPhone(text), NUMBER, text)
  for (const text of ["12345", "", "abc", "+0911223344"]) assert.equal(toPhone(text), null, text)
})

test("a phone number is enough for an account", async () => {
  const body = { username: "Liya", contact: "0911 22 33 44", password: PASSWORD }
  const made = await request("POST", "/auth/register", { body })
  assert.deepEqual([made.status, made.data.contact], [201, NUMBER])
  const code = () => /\d{6}/.exec(smsOutbox.at(-1).text)[0]
  const verified = await request("POST", "/auth/verify", { body: { contact: "+251911223344", code: code() }, headers: mobile })
  assert.deepEqual([verified.data.user.phone, verified.data.user.email], [NUMBER, null])
  assert.equal((await request("POST", "/auth/login", { body })).status, 200)
  assert.equal((await request("POST", "/auth/register", { body })).error.code, "CONTACT_TAKEN")

  await request("POST", "/auth/forgot-password", { body: { contact: body.contact } })
  const wrongUse = await request("POST", "/auth/verify", { body: { contact: body.contact, code: code() } })
  assert.equal(wrongUse.error.code, "CODE_WRONG")
  const saved = await request("POST", "/auth/reset-password", { body: { contact: body.contact, code: code(), password: "Another-one-2" } })
  assert.equal(saved.status, 204, saved.text)
  assert.equal((await request("POST", "/auth/login", { body: { ...body, password: "Another-one-2" } })).status, 200)
  assert.equal((await request("POST", "/auth/login", { body: { contact: "12", password: "x" } })).status, 422)
})

test("workers without an email are invited by SMS", async () => {
  const admin = await makeUser("admin", "ADMIN")
  const invited = await admin.post("/users/invite", { username: "Kebede", contact: "0922334455", role: "WORKER" })
  assert.deepEqual([invited.status, invited.data.phone], [201, "+251922334455"])
  const token = /reset-password\/(\w+)/.exec(smsOutbox.at(-1).text)[1]
  assert.equal((await request("POST", "/auth/reset-password", { body: { token, password: "Worker-pass-1" } })).status, 204)
  assert.equal((await request("POST", "/auth/login", { body: { contact: "0922334455", password: "Worker-pass-1" } })).data.user.role, "WORKER")
})

test("one SMS is enough for a report, and the same number hears the news", async () => {
  assert.match(await sms("Hello"), /what is broken and where/)
  const thanks = await sms("Deep pothole in Bole near Edna Mall. Cars swerve into the bus stop.")
  const [code] = /NG-\d{5}/.exec(thanks)
  const report = await prisma.report.findFirst({ include: { location: true, reporter: true } })
  assert.deepEqual([report.title, report.channel, report.isApproximate, report.regionId], ["Deep pothole in Bole near Edna Mall", "SMS", true, region.id])
  assert.equal(report.assignedToId, officer.id)
  assert.equal(await sms(code.toLowerCase()), `${code}: waiting for an officer.`)

  await step(officer, report.id, "request-info", { note: "Which side of the road?" })
  assert.match(smsOutbox.at(-1).text, /Which side of the road\? Answer this message\./)
  assert.match(await sms("The right side, going north"), /passed your answer on/)
  assert.equal((await officer.get(`/reports/${report.id}`)).data.status, "PENDING")

  await fix(report.id)
  assert.match(smsOutbox.at(-1).text, /is fixed\. Answer 1 to 5/)
  assert.match(await sms("No"), /What is still wrong/)
  assert.match(await sms("The hole is still there"), /open again/)
  await prisma.report.update({ where: { id: report.id }, data: { assignedToWorkerId: null } })
  const data = new FormData()
  data.append("note", "Filled properly")
  await step(officer, report.id, "resolve", data)
  assert.match(await sms("4"), /Thank you for telling us/)
  assert.equal((await officer.get(`/reports/${report.id}`)).data.feedback.rating, 4)
})

test("an SMS without an area is asked for one, in the language it was written in", async () => {
  const asked = await sms("ትልቅ ጉድጓድ በመንገዱ መሃል ላይ አለ")
  assert.match(asked, /በየትኛው አካባቢ/)
  assert.match(asked, /1 Adama\n2 Bole/)
  assert.match(await sms("9"), /በየትኛው አካባቢ/)
  assert.match(await sms("2"), /NG-00001/)
  assert.equal((await prisma.report.findFirst()).regionId, region.id)
  assert.equal((await prisma.user.findUnique({ where: { phone: NUMBER } })).locale, "am")
})

test("the gateway's secret is checked, and a repeated message only counts once", async () => {
  assert.equal((await request("POST", "/bots/sms/wrong", { body: { from: NUMBER, text: "Hello" } })).status, 404)
  await sms("Deep pothole in Bole near Edna Mall", { id: "same" })
  await sms("Deep pothole in Bole near Edna Mall", { id: "same" })
  assert.equal(await prisma.report.count(), 1)
  assert.equal(smsOutbox.length, 1)
})

test("reports sent by SMS move into the account made later with that number", async () => {
  await sms("Deep pothole in Bole near Edna Mall")
  const hana = await makeUser("hana")
  assert.equal((await hana.post("/me/contact", { contact: "0911223344" })).status, 204)
  const code = /\d{6}/.exec(smsOutbox.at(-1).text)[0]
  const samuel = await makeUser("samuel")
  assert.equal((await samuel.post("/me/contact/verify", { contact: "0911223344", code })).error.code, "CODE_WRONG")
  assert.equal((await hana.post("/me/contact/verify", { contact: "0911223344", code })).data.phone, NUMBER)
  assert.equal((await hana.get("/reports")).meta.total, 1)
  assert.equal((await samuel.post("/me/contact", { contact: "0911223344" })).error.code, "CONTACT_TAKEN")
})

test("Telegram takes a photo and the exact place", async () => {
  assert.equal((await write({ text: "/start" }, { secret: "wrong" })).status, 404)
  assert.match((await write({ photo: [{ file_id: "small" }, { file_id: "large" }] })).text, /Got the photo\. Tell us a bit more/)
  const asked = await write({ text: "The street lights are out along the school" })
  assert.equal(asked.reply_markup.keyboard[0][0].request_location, true)
  const thanks = await write({ location: { latitude: 9.5, longitude: 38.5 } })
  assert.match(thanks.text, /Your report is NG-00001/)
  const report = await prisma.report.findFirst({ include: { reporter: true, location: true } })
  assert.deepEqual([report.channel, report.isApproximate, report.imageUrls.length, report.location.latitude, report.reporter.username], ["TELEGRAM", false, 1, 9.5, "Abel"])

  await step(officer, report.id, "verify", {})
  assert.match(said.at(-1).text, /is verified/)
  await step(officer, report.id, "assign", { workerId: worker.id })
  await step(worker, report.id, "start")
  assert.match(said.at(-1).text, /has started/)
  await write({ text: "/start" }, { id: 5000 })
  const before = said.length
  await write({ text: "/start" }, { id: 5000 })
  assert.equal(said.length, before)
})

test("staff numbers and paused accounts can't send reports by message", async () => {
  await prisma.user.update({ where: { id: worker.id }, data: { phone: NUMBER } })
  assert.match(await sms("Deep pothole in Bole near Edna Mall"), /staff account/)
  await prisma.user.update({ where: { id: worker.id }, data: { isActive: false } })
  smsOutbox.length = 0
  await sms("Deep pothole in Bole near Edna Mall")
  assert.deepEqual([smsOutbox.length, await prisma.report.count()], [0, 0])
})

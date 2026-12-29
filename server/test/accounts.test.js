import assert from "node:assert/strict"
import crypto from "node:crypto"
import { after, before, beforeEach, test } from "node:test"
import { PASSWORD, makeUser, mobile, outbox, prisma, request, reset, startServer } from "./helpers.js"

let server
before(async () => (server = await startServer()))
after(() => server.stop())
beforeEach(reset)

const cookieOf = (response) => response.headers.get("set-cookie")?.split(";")[0]

test("a wrong password never signs anyone in", async () => {
  await makeUser("admin", "ADMIN")
  const wrong = await request("POST", "/auth/login", { body: { contact: "admin@test.et", password: "nope" } })
  assert.equal(wrong.status, 401)
  assert.equal(cookieOf(wrong), undefined)
  const unknown = await request("POST", "/auth/login", { body: { contact: "ghost@test.et", password: "nope" } })
  assert.equal(unknown.error.message, wrong.error.message)
})

test("browsers get a cookie that scripts can't read, and the app gets a token", async () => {
  await makeUser("hana")
  const body = { contact: "HANA@test.et ", password: PASSWORD }
  const web = await request("POST", "/auth/login", { body })
  assert.equal(web.status, 200)
  assert.match(web.headers.get("set-cookie"), /HttpOnly/)
  assert.equal(web.data.token, undefined)
  assert.equal(JSON.stringify(web.data).includes("password"), false)
  const me = await request("GET", "/auth/me", { headers: { cookie: cookieOf(web) } })
  assert.equal(me.data.username, "hana")
  const app = await request("POST", "/auth/login", { body, headers: mobile })
  assert.ok(app.data.token)
  assert.equal(app.headers.get("set-cookie"), null)
})

test("a page on another site can't use someone's cookie", async () => {
  await makeUser("hana")
  const web = await request("POST", "/auth/login", { body: { contact: "hana@test.et", password: PASSWORD } })
  const change = (origin) =>
    request("PATCH", "/me", { body: { username: "Changed" }, headers: { cookie: cookieOf(web), origin } })
  assert.equal((await change("https://evil.example")).error.code, "BAD_ORIGIN")
  assert.equal((await change("http://localhost:3000")).status, 200)
})

test("too many wrong passwords block that account, not everyone behind the same address", async () => {
  await makeUser("target")
  await makeUser("neighbor")
  const login = (contact, password) => request("POST", "/auth/login", { body: { contact, password } })
  const tries = await Promise.all(Array.from({ length: 9 }, () => login("target@test.et", "nope")))
  assert.equal(tries.filter(({ status }) => status === 429).length, 1)
  assert.equal((await login("neighbor@test.et", PASSWORD)).status, 200)
})

test("signing up asks for the emailed code, and guessing runs out", async () => {
  const body = { username: "Liya", contact: "liya@test.et", password: PASSWORD }
  assert.equal((await request("POST", "/auth/register", { body })).status, 201)
  const early = await request("POST", "/auth/login", { body })
  assert.equal(early.error.code, "NOT_VERIFIED")
  const { code } = outbox.at(-1)
  const verify = (value) => request("POST", "/auth/verify", { body: { contact: body.contact, code: value }, headers: mobile })
  const wrong = code === "000000" ? "111111" : "000000"
  for (let i = 0; i < 5; i++) assert.equal((await verify(wrong)).error.code, "CODE_WRONG")
  assert.equal((await verify(code)).error.code, "CODE_EXPIRED")
  await request("POST", "/auth/verify/resend", { body: { contact: body.contact } })
  assert.ok((await verify(outbox.at(-1).code)).data.token)
  const stored = JSON.stringify(await prisma.oTPVerification.findMany())
  assert.equal(stored.includes(code), false)
})

test("a password reset works once and signs out other devices", async () => {
  const hana = await makeUser("hana")
  assert.equal((await request("POST", "/auth/forgot-password", { body: { contact: "nobody@test.et" } })).status, 204)
  assert.equal(outbox.length, 0)
  await request("POST", "/auth/forgot-password", { body: { contact: hana.email } })
  const token = outbox[0].action.url.split("/").at(-1)
  const save = () => request("POST", "/auth/reset-password", { body: { token, password: "Another-one-2" } })
  assert.equal((await save()).status, 204)
  assert.equal((await save()).error.code, "LINK_EXPIRED")
  assert.equal((await hana.get("/auth/me")).status, 401)
})

test("changing a password needs the current one", async () => {
  const hana = await makeUser("hana")
  const wrong = await hana.put("/me/password", { currentPassword: "nope", password: "Another-one-2" })
  assert.equal(wrong.error.code, "BAD_PASSWORD")
  assert.equal((await hana.put("/me/password", { currentPassword: PASSWORD, password: "Another-one-2" })).status, 204)
})

test("a paused person is signed out at once and can't come back", async () => {
  const admin = await makeUser("admin", "ADMIN")
  const worker = await makeUser("worker", "WORKER")
  assert.equal((await admin.patch(`/users/${worker.id}`, { isActive: false })).status, 200)
  assert.equal((await worker.get("/auth/me")).status, 401)
  const back = await request("POST", "/auth/login", { body: { contact: worker.email, password: PASSWORD } })
  assert.equal(back.error.code, "ACCOUNT_PAUSED")
})

test("invited staff set their own password", async () => {
  const admin = await makeUser("admin", "ADMIN")
  const invited = await admin.post("/users/invite", { username: "Dawit", contact: "dawit@test.et", role: "OFFICER" })
  assert.equal(invited.status, 201)
  const token = outbox[0].action.url.match(/reset-password\/(\w+)/)[1]
  await request("POST", "/auth/reset-password", { body: { token, password: "Officer-pass-1" } })
  const login = await request("POST", "/auth/login", { body: { contact: "dawit@test.et", password: "Officer-pass-1" } })
  assert.equal(login.data.user.role, "OFFICER")
})

test("the last administrator can't leave or be removed", async () => {
  const admin = await makeUser("admin", "ADMIN")
  const closing = await request("DELETE", "/me", { token: admin.token, body: { currentPassword: PASSWORD } })
  assert.equal(closing.error.code, "LAST_ADMIN")
})

test("closing an account removes the personal details", async () => {
  const hana = await makeUser("hana")
  assert.equal((await request("DELETE", "/me", { token: hana.token, body: { currentPassword: PASSWORD } })).status, 204)
  const row = await prisma.user.findUnique({ where: { id: hana.id } })
  assert.deepEqual([row.username, row.email, row.password, row.isActive], ["Former member", null, null, false])
})

test("Telegram sign in checks the signature and its age", async () => {
  const { default: env } = await import("../src/config/env.js")
  Object.assign(env, { TELEGRAM_BOT_TOKEN: "123:abc" })
  env.has.telegram = true
  const sign = (fields) => {
    const text = Object.keys(fields).sort().map((key) => `${key}=${fields[key]}`).join("\n")
    const secret = crypto.createHash("sha256").update("123:abc").digest()
    return { ...fields, hash: crypto.createHmac("sha256", secret).update(text).digest("hex") }
  }
  const now = Math.floor(Date.now() / 1000)
  const send = (body) => request("POST", "/auth/telegram", { body })
  const good = sign({ id: "77", first_name: "Abel", auth_date: String(now) })
  assert.equal((await send(good)).data.user.username, "Abel")
  assert.equal((await send({ ...good, first_name: "Mallory" })).status, 401)
  assert.equal((await send(sign({ id: "77", first_name: "Abel", auth_date: String(now - 90_000) }))).status, 401)
})

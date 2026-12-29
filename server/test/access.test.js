import assert from "node:assert/strict"
import { after, before, beforeEach, test } from "node:test"
import { PASSWORD, app, makeUser, prisma, request, reset, square, startServer } from "./helpers.js"

let server
before(async () => (server = await startServer()))
after(() => server.stop())
beforeEach(reset)

const OPEN = [
  "GET /health",
  "GET /categories",
  "GET /public/config",
  "GET /public/stats",
  "GET /public/reports",
  "GET /public/track/:code",
  "POST /auth/register",
  "POST /auth/verify",
  "POST /auth/verify/resend",
  "POST /auth/login",
  "POST /auth/google",
  "POST /auth/telegram",
  "POST /auth/forgot-password",
  "POST /auth/reset-password",
  "POST /auth/logout",
  "GET /public/plans",
  "GET /public/regions",
  "GET /partner/:token",
  "POST /partner/:token/accept",
  "POST /partner/:token/update",
  "POST /partner/:token/complete",
  "POST /partner/:token/decline",
  "POST /bots/sms/:secret",
  "POST /bots/telegram",
]

const PREFIXES = ["auth", "me", "public", "reports", "users", "categories", "regions", "messages", "notifications", "feedback", "policies", "activity", "stats", "settings", "system", "teams", "shifts", "plans", "partner", "bots"]

const allRoutes = () => {
  const routers = app.router.stack.filter((layer) => layer.name === "router")
  assert.equal(routers.length, PREFIXES.length, "Add the new module to PREFIXES")
  return routers.flatMap((layer, index) =>
    layer.handle.stack
      .filter((inner) => inner.route)
      .flatMap(({ route }) =>
        Object.keys(route.methods).map((method) => `${method.toUpperCase()} /${PREFIXES[index]}${route.path === "/" ? "" : route.path}`)
      )
  )
}

test("every route needs a signed in person unless it is listed as open", async () => {
  const routes = allRoutes().filter((route) => !OPEN.includes(route))
  assert.ok(routes.length > 50)
  for (const route of routes) {
    const [method, path] = route.split(" ")
    const response = await request(method, path.replace(/:\w+/g, crypto.randomUUID()), method === "GET" ? {} : { body: {} })
    assert.equal(response.status, 401, route)
  }
})

test("residents and workers can't reach staff tools", async () => {
  const people = [await makeUser("citizen"), await makeUser("worker", "WORKER")]
  const id = crypto.randomUUID()
  for (const person of people) {
    for (const [method, path, body] of [
      ["get", "/users"],
      ["get", `/users/${id}`],
      ["patch", `/users/${person.id}`, { role: "ADMIN" }],
      ["del", `/users/${id}`],
      ["post", "/users/invite", { username: "Eve", contact: "eve@test.et", role: "ADMIN" }],
      ["post", "/categories", { name: "Mine" }],
      ["post", "/regions", {}],
      ["get", "/teams"],
      ["post", "/teams", { name: "Mine", kind: "INTERNAL" }],
      ["get", "/shifts"],
      ["get", "/reports/alerts"],
      ["get", "/stats/costs"],
      ["get", "/stats/trouble-spots"],
      ["post", "/plans", { title: "Party" }],
      ["get", "/policies"],
      ["put", "/policies/CITIZEN", { permissions: { canViewUsers: true } }],
      ["get", "/activity"],
      ["get", "/stats/overview"],
      ["get", "/settings"],
      ["get", "/system/export.json"],
      ["get", "/feedback"],
      ["get", "/reports/export.csv"],
      ["post", "/notifications/announce", { title: "Hello", message: "Hello all" }],
    ]) {
      assert.equal((await person[method](path, body)).status, 403, `${person.role} ${method} ${path}`)
    }
  }
  assert.equal(await prisma.user.count({ where: { role: "ADMIN" } }), 0)
})

test("officers can't run the system", async () => {
  const officer = await makeUser("officer", "OFFICER")
  for (const path of ["/users", "/policies", "/settings", "/activity", "/system/health", "/stats/officers"]) {
    assert.equal((await officer.get(path)).status, 403, path)
  }
  for (const path of ["/teams", "/shifts"]) assert.equal((await officer.post(path, {})).status, 403, path)
})

test("a changed permission takes effect, and an administrator can't lock everyone out", async () => {
  const admin = await makeUser("admin", "ADMIN")
  const officer = await makeUser("officer", "OFFICER")
  assert.equal((await officer.get("/users")).status, 403)
  await admin.put("/policies/OFFICER", { permissions: { canViewUsers: true, canViewReports: false } })
  assert.equal((await officer.get("/users")).status, 200)
  assert.equal((await officer.get("/reports")).status, 403)
  const locked = await admin.put("/policies/ADMIN", { permissions: { canToggleSystemPolicy: false } })
  assert.equal(locked.data.ADMIN.canToggleSystemPolicy, true)
})

test("no answer ever carries a password or token", async () => {
  const admin = await makeUser("admin", "ADMIN")
  await makeUser("officer", "OFFICER")
  for (const path of ["/users", `/users/${admin.id}`, "/users/contacts?q=o", "/users/workers", "/stats/officers", "/system/export.json", "/activity"]) {
    const { status, text } = await admin.get(path)
    assert.equal(status, 200, path)
    assert.doesNotMatch(text, /"password|resetPassword|tokenVersion|\$2b\$/, path)
  }
})

test("regions, officers and categories", async () => {
  const admin = await makeUser("admin", "ADMIN")
  const officer = await makeUser("officer", "OFFICER")
  const citizen = await makeUser("citizen")
  const made = await admin.post("/regions", { name: "Bole", polygon: square(38, 9), officerIds: [officer.id] })
  assert.deepEqual(made.data.officers.map(({ username }) => username), ["officer"])
  assert.equal((await admin.post("/regions", { name: "Bad", polygon: square(38, 9), officerIds: [citizen.id] })).status, 400)
  const broken = { type: "Polygon", coordinates: [[[38, 9], [39, 9]]] }
  assert.equal((await admin.post("/regions", { name: "Line", polygon: broken })).status, 422)
  const renamed = await admin.patch(`/regions/${made.data.id}`, { name: "Bole East" })
  assert.equal(renamed.data.officers.length, 1)
  const category = await admin.post("/categories", { name: "Roads" })
  assert.equal((await admin.post("/categories", { name: "Roads" })).status, 409)
  assert.equal((await admin.del(`/categories/${category.data.id}`)).status, 204)
  assert.equal((await admin.del(`/regions/${made.data.id}`)).status, 204)
})

test("settings are checked before they are saved", async () => {
  const admin = await makeUser("admin", "ADMIN")
  assert.equal((await admin.patch("/settings", { reopenDays: 0 })).status, 422)
  const saved = await admin.patch("/settings", { reopenDays: 7 })
  assert.equal(saved.data.reopenDays, 7)
  assert.equal(saved.data.slaHours.CRITICAL, 24)
})

test("the activity log uses the same role names as the rest", async () => {
  const admin = await makeUser("admin", "ADMIN")
  const officer = await makeUser("officer", "OFFICER")
  await admin.post("/categories", { name: "Roads" })
  await request("POST", "/auth/login", { body: { contact: officer.email, password: PASSWORD } })
  const roles = (await admin.get("/activity")).data.map(({ actorRole }) => actorRole)
  assert.deepEqual(roles, ["OFFICER", "ADMIN"])
  assert.equal((await admin.get("/activity?role=OFFICER")).data.length, 1)
})

test("the apps learn what this server offers", async () => {
  const admin = await makeUser("admin", "ADMIN")
  await admin.patch("/settings", { allowAnonymous: false })
  const { data } = await request("GET", "/public/config")
  assert.deepEqual(data, {
    allowAnonymous: false,
    reopenDays: 14,
    emergencyNumbers: [],
    proofRadius: 200,
    voiceNotes: false,
    phoneNumbers: true,
    smsNumber: null,
    telegramBot: null,
    googleClientId: null,
    webUrl: "http://localhost:3000",
  })
})

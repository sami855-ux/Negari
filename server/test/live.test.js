import assert from "node:assert/strict"
import { after, before, beforeEach, test } from "node:test"
import { io } from "socket.io-client"
import { form, makeUser, openFile, photo, prisma, reset, startServer, waitFor } from "./helpers.js"

let server
const sockets = []
before(async () => (server = await startServer()))
after(async () => {
  sockets.forEach((socket) => socket.close())
  await server.stop()
})
beforeEach(reset)

const connect = (auth) =>
  new Promise((resolve, reject) => {
    const socket = io(server.url, { auth, transports: ["websocket"], reconnection: false })
    sockets.push(socket)
    socket.on("connect", () => resolve(socket))
    socket.on("connect_error", reject)
  })
const next = (socket, event) => new Promise((resolve) => socket.once(event, resolve))

test("live updates need a signed in person", async () => {
  await assert.rejects(connect({}))
  await assert.rejects(connect({ token: "made-up" }))
})

test("messages arrive live, are read, and only their writer can delete them", async () => {
  const officer = await makeUser("officer", "OFFICER")
  const worker = await makeUser("worker", "WORKER")
  const outsider = await makeUser("outsider", "WORKER")
  const { ticket } = (await worker.get("/auth/socket-ticket")).data
  const workerSocket = await connect({ token: ticket })
  const officerSocket = await connect({ token: officer.token })

  const arrives = next(workerSocket, "message")
  const sent = await officer.post(`/messages/with/${worker.id}`, form({ text: "Can you look at this?" }, [["image", await photo()]]))
  assert.equal(sent.status, 201, sent.text)
  const live = await arrives
  assert.deepEqual([live.text, live.isMine, Boolean(live.image)], ["Can you look at this?", false, true])
  assert.equal((await worker.get("/messages")).data[0].unread, 1)

  const seen = next(officerSocket, "message:read")
  await worker.post(`/messages/with/${officer.id}/read`)
  assert.equal((await seen).by, worker.id)

  assert.equal((await outsider.del(`/messages/${sent.data.id}`)).status, 404)
  assert.equal((await worker.del(`/messages/${sent.data.id}`)).status, 404)
  assert.equal((await openFile(server, sent.data.image)).status, 200)
  assert.equal((await officer.del(`/messages/${sent.data.id}`)).status, 204)
  await waitFor(async () => (await openFile(server, sent.data.image)).status === 404)
  assert.equal((await outsider.get("/messages")).data.length, 0)
})

test("residents can only write to people they share a report with", async () => {
  const officer = await makeUser("officer", "OFFICER")
  const hana = await makeUser("hana")
  const samuel = await makeUser("samuel")
  assert.equal((await hana.post(`/messages/with/${samuel.id}`, { text: "Hi" })).status, 403)
  assert.equal((await hana.post(`/messages/with/${officer.id}`, { text: "Hi" })).status, 403)
  await prisma.report.create({
    data: {
      title: "Pothole",
      description: "Deep",
      location: { create: { latitude: 9, longitude: 38 } },
      reporter: { connect: { id: hana.id } },
      assignedTo: { connect: { id: officer.id } },
    },
  })
  assert.equal((await hana.post(`/messages/with/${officer.id}`, { text: "Hi" })).status, 201)
})

test("a paused account loses its live connection", async () => {
  const admin = await makeUser("admin", "ADMIN")
  const worker = await makeUser("worker", "WORKER")
  const socket = await connect({ token: worker.token })
  await waitFor(async () => (await prisma.user.findUnique({ where: { id: worker.id } })).isOnline)
  const closed = next(socket, "disconnect")
  await admin.patch(`/users/${worker.id}`, { isActive: false })
  await closed
})

test("announcements reach the people chosen", async () => {
  const admin = await makeUser("admin", "ADMIN")
  const hana = await makeUser("hana")
  const worker = await makeUser("worker", "WORKER")
  const socket = await connect({ token: hana.token })
  const arrives = next(socket, "notification")
  const sent = await admin.post("/notifications/announce", { title: "Water work", message: "No water on Friday", role: "CITIZEN" })
  assert.equal(sent.data.sent, 1)
  assert.equal((await arrives).title, "Water work")
  assert.equal((await worker.get("/notifications")).meta.total, 0)
  await hana.post("/notifications/read-all")
  assert.equal((await hana.get("/notifications")).meta.unread, 0)
})

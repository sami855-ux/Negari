import assert from "node:assert/strict"
import { beforeEach, test } from "node:test"
import { ApiError } from "../src/lib/api"
import { closeOutbox, flush, openOutbox, post, retry } from "../src/lib/outbox"
import { stored } from "./fakes/async-storage"
import { files } from "./fakes/file-system"

type Sent = { path: string; key: string | undefined; body: unknown }
let answers: (() => Response | Error)[] = []
let sent: Sent[] = []
let refused: string[] = []

const ok = (data: unknown = {}) => () => Response.json({ data })
const offline = () => new Error("Network request failed")
const refuse = (status: number, code: string) => () => Response.json({ error: { code, message: code } }, { status })

globalThis.fetch = (async (url: string, { headers, body }: { headers: Record<string, string>; body?: unknown }) => {
  sent.push({ path: new URL(url).pathname.replace("/api", ""), key: headers["idempotency-key"], body })
  const answer = (answers.shift() ?? ok())()
  if (answer instanceof Error) throw answer
  return answer
}) as unknown as typeof fetch

const waiting = (user = "hana") => JSON.parse(stored.get(`negari.outbox.${user}`) ?? "[]")
const start = (id: string) => post<{ id: string }>({ path: `/reports/${id}/start`, step: "start", title: `Report ${id}`, reportId: id, values: {}, photos: [] })
const open = (user = "hana") => openOutbox(user, { onSent: () => {}, onRefused: ({ title }, { code }) => refused.push(`${title}: ${code}`) })

beforeEach(async () => {
  closeOutbox()
  stored.clear()
  files.clear()
  answers = []
  sent = []
  refused = []
  await open()
})

test("with a connection a step goes out at once", async () => {
  answers = [ok({ id: "a" })]
  assert.deepEqual(await start("a"), { id: "a" })
  assert.equal(waiting().length, 0)
})

test("without a connection everything is kept and sent later as the same request", async () => {
  answers = [offline]
  const photos = [{ uri: "phone:/cache/a.jpg", name: "1.jpg", type: "image/jpeg" }]
  const video = { uri: "phone:/cache/b.mp4", name: "2.mp4", type: "video/mp4" }
  const answer = await post({ path: "/reports", step: "report", title: "Pothole", values: { title: "Pothole", categoryId: "", isUrgent: false }, photos, video })
  assert.equal(answer, null)
  const [parcel] = waiting()
  assert.deepEqual(parcel.values, { title: "Pothole", isUrgent: "false" })
  for (const name of ["1.jpg", "2.mp4"]) assert.ok(files.has(`phone:/documents/outbox/${parcel.id}/${name}`))

  await flush()
  assert.equal(sent.length, 2)
  assert.equal(sent[1].key, sent[0].key)
  const form = sent[1].body as FormData
  assert.deepEqual([form.getAll("images").length, form.getAll("video").length], [1, 1])
  assert.equal(waiting().length, 0)
  assert.equal(files.size, 0)
})

test("a step the server refuses right away is not kept", async () => {
  answers = [refuse(409, "STEP_CLOSED")]
  await assert.rejects(start("a"), (error) => error instanceof ApiError && error.code === "STEP_CLOSED")
  assert.equal(waiting().length, 0)
})

test("one refused step does not hold back the others", async () => {
  answers = [offline, offline]
  await start("a")
  await start("b")
  answers = [refuse(409, "STEP_CLOSED"), ok()]
  await flush()
  assert.deepEqual(refused, ["Report a: STEP_CLOSED"])
  assert.deepEqual(waiting().map(({ title, problem }: { title: string; problem?: { code: string } }) => [title, problem?.code]), [["Report a", "STEP_CLOSED"]])

  await flush()
  assert.equal(sent.length, 4)
  await retry(waiting()[0].id)
  assert.equal(waiting().length, 0)
})

test("steps go out in the order they were made and stop while the server is away", async () => {
  answers = [offline, offline]
  await start("a")
  await start("b")
  answers = [refuse(503, "UNAVAILABLE")]
  await flush()
  assert.equal(sent.length, 3)
  await flush()
  assert.deepEqual(sent.slice(3).map(({ path }) => path), ["/reports/a/start", "/reports/b/start"])
})

test("what waits belongs to the person who made it and survives a restart", async () => {
  answers = [offline]
  await start("a")
  closeOutbox()
  await open("abebe")
  assert.equal(sent.length, 1)
  closeOutbox()
  await open("hana")
  assert.equal(sent.length, 2)
  assert.equal(waiting().length, 0)
})

test("a cost waits like every other step and leaves out what is empty", async () => {
  answers = [offline]
  const values = { kind: "MATERIAL", name: "Cold asphalt", quantity: 12, unit: "", unitPrice: 1250.5 }
  assert.equal(await post({ path: "/reports/a/costs", step: "cost", title: "Pothole", reportId: "a", values, photos: [] }), null)
  assert.deepEqual(waiting()[0].values, { kind: "MATERIAL", name: "Cold asphalt", quantity: "12", unitPrice: "1250.5" })
  await flush()
  assert.deepEqual(sent.map(({ path }) => path), ["/reports/a/costs", "/reports/a/costs"])
  assert.equal(waiting().length, 0)
})

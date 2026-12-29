import http from "node:http"
import bcrypt from "bcrypt"
import sharp from "sharp"

process.env.NODE_ENV = "test"
process.env.JWT_SECRET ??= "only-for-tests-only-for-tests-only"
process.env.FRONTEND_URL = "http://localhost:3000"
process.env.DATABASE_URL ??= "postgresql://postgres:postgres@localhost:5432/negari_test"
if (!/test/.test(new URL(process.env.DATABASE_URL).pathname)) {
  throw new Error("Tests erase the database, so its name must contain the word test")
}

export const { default: app } = await import("../src/app.js")
const { startRealtime } = await import("../src/realtime/socket.js")
const { clearPolicyCache } = await import("../src/services/permissions.js")
export const { default: prisma } = await import("../src/lib/prisma.js")
export const { outbox } = await import("../src/services/mailer.js")
export const { smsOutbox } = await import("../src/services/sms.js")

export const PASSWORD = "Correct-horse-1"
const hash = await bcrypt.hash(PASSWORD, 4)

export const startServer = async () => {
  const server = http.createServer(app)
  const io = await startRealtime(server)
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve))
  const url = `http://127.0.0.1:${server.address().port}`
  process.env.TEST_URL = url
  return {
    url,
    stop: async () => {
      await io.close()
      server.close()
      await prisma.$disconnect()
    },
  }
}

export const reset = async () => {
  const tables = await prisma.$queryRaw`SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`
  await prisma.$executeRawUnsafe(`TRUNCATE ${tables.map(({ tablename }) => `"${tablename}"`).join(", ")} RESTART IDENTITY CASCADE`)
  clearPolicyCache()
  outbox.length = 0
  smsOutbox.length = 0
}

export const request = async (method, path, { body, token, headers = {} } = {}) => {
  const isForm = body instanceof FormData
  const response = await fetch(`${process.env.TEST_URL}/api${path}`, {
    method,
    headers: {
      ...(body && !isForm && { "content-type": "application/json" }),
      ...(token && { authorization: `Bearer ${token}` }),
      ...headers,
    },
    body: isForm ? body : body && JSON.stringify(body),
  })
  const text = await response.text()
  const isJson = response.headers.get("content-type")?.includes("json")
  return { status: response.status, headers: response.headers, text, ...(isJson && text ? JSON.parse(text) : {}) }
}

export const mobile = { "x-negari-client": "mobile" }

export const makeUser = async (name, role = "CITIZEN", extra = {}) => {
  const user = await prisma.user.create({
    data: { username: name, email: `${name}@test.et`, password: hash, role, isVerified: true, ...extra },
  })
  const { signSession } = await import("../src/lib/tokens.js")
  const token = signSession(user)
  const call = (method) => (path, body) => request(method, path, { body, token })
  return { ...user, token, get: call("GET"), post: call("POST"), put: call("PUT"), patch: call("PATCH"), del: call("DELETE") }
}

export const square = (west, south, size = 1) => ({
  type: "Polygon",
  coordinates: [[[west, south], [west + size, south], [west + size, south + size], [west, south + size], [west, south]]],
})

const degrees = (value) => `${Math.floor(value * 1e6)}/1000000 0/1 0/1`

/** With a place or a time, the photo carries the tags a phone would write. */
export const photo = async (tags) => {
  const image = sharp({ create: { width: 900, height: 600, channels: 3, background: "#889" } }).jpeg()
  const place = tags === true ? { latitude: 9 } : tags
  const data = await (place
    ? image.withExif({
        IFD0: { Make: "SecretPhone" },
        IFD2: place.taken ? { DateTimeOriginal: place.taken } : {},
        IFD3: {
          GPSLatitude: degrees(place.latitude),
          GPSLatitudeRef: "N",
          ...(place.longitude && { GPSLongitude: degrees(place.longitude), GPSLongitudeRef: "E" }),
        },
      })
    : image
  ).toBuffer()
  return new Blob([data], { type: "image/jpeg" })
}

export const openFile = (server, url) => fetch(url.replace(/^https?:\/\/[^/]+/, server.url))

export const form = (fields, files = []) => {
  const data = new FormData()
  for (const [key, value] of Object.entries(fields)) if (value !== undefined) data.append(key, String(value))
  for (const [key, blob] of files) data.append(key, blob, "photo.jpg")
  return data
}

export const waitFor = async (check, tries = 50) => {
  for (let i = 0; i < tries; i++) {
    const value = await check()
    if (value) return value
    await new Promise((resolve) => setTimeout(resolve, 20))
  }
  throw new Error("Waited too long")
}

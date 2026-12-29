import assert from "node:assert/strict"
import { afterEach, test } from "node:test"
import { toEthiopian } from "../src/lib/ethiopian"
import { ago, categoryName, date, dateTime, distance, place, trailSteps } from "../src/lib/format"
import { setLocale } from "../src/lib/i18n"
import type { Report } from "../src/lib/types"

const DAY = 86_400_000
const person = { id: "1", username: "Abebe", profilePicture: null, role: "WORKER" as const }
const report = (values: Partial<Report>) => ({ worker: null, confirmedAt: null, ...values }) as Report

afterEach(() => setLocale("en"))

test("the Ethiopian calendar agrees with the system's own", () => {
  const reference = new Intl.DateTimeFormat("en-u-ca-ethiopic-nu-latn", { year: "numeric", month: "numeric", day: "numeric", timeZone: "UTC" })
  for (let day = 0; day < 6000; day++) {
    const time = new Date(Date.UTC(2019, 0, 1, 12) + day * DAY)
    const parts = Object.fromEntries(reference.formatToParts(time).map(({ type, value }) => [type, Number(value)]))
    const local = new Date(time.getUTCFullYear(), time.getUTCMonth(), time.getUTCDate(), 12)
    assert.deepEqual(toEthiopian(local), { year: parts.year, month: parts.month, day: parts.day }, time.toISOString())
  }
})

test("dates follow the language", () => {
  const newYear = new Date(2026, 8, 11, 8, 5)
  assert.equal(date(newYear), "11 Sep 2026")
  assert.equal(dateTime(newYear), "11 Sep, 08:05")
  setLocale("am")
  assert.equal(date(newYear), "መስከረም 1, 2019")
  assert.equal(dateTime(newYear), "መስከረም 1, 08:05")
})

test("times close to now are said in words", () => {
  const before = (ms: number) => new Date(Date.now() - ms)
  assert.equal(ago(before(20_000)), "just now")
  assert.equal(ago(before(5 * 60_000)), "5 min ago")
  assert.equal(ago(before(3 * 3_600_000)), "3 h ago")
  assert.equal(ago(before(DAY + 1000)), "yesterday")
  assert.equal(ago(before(9 * DAY)), "9 days ago")
  assert.equal(ago(before(60 * DAY)), date(before(60 * DAY)))
})

test("a report walks its trail step by step", () => {
  const at = (values: Partial<Report>) => trailSteps(report(values)).findIndex(({ state }) => state === "now")
  assert.equal(at({ status: "PENDING" }), 0)
  assert.equal(at({ status: "NEEDS_MORE_INFO" }), 0)
  assert.equal(at({ status: "VERIFIED" }), 1)
  assert.equal(at({ status: "VERIFIED", worker: person }), 2)
  assert.equal(at({ status: "IN_PROGRESS", worker: person }), 3)
  assert.equal(at({ status: "RESOLVED", worker: person }), 4)
  assert.equal(at({ status: "RESOLVED", worker: person, confirmedAt: new Date().toISOString() }), 5)
})

test("places and distances are easy to read", () => {
  const location = { latitude: 9, longitude: 38, address: null, city: null, area: null }
  assert.equal(place({ location: { ...location, address: "Cameroon Street", area: "Bole" }, region: null }), "Cameroon Street, Bole")
  assert.equal(place({ location, region: { id: "1", name: "Arada" } }), "Arada")
  assert.equal(place({ location, region: null }), "Pinned on the map")
  assert.equal(distance(64), "64 m")
  assert.equal(distance(1540), "1.5 km")
})

test("built in categories are translated, added ones keep their name", () => {
  setLocale("am")
  assert.equal(categoryName({ name: "Roads" }), "መንገዶች")
  assert.equal(categoryName({ name: "Bus stops" }), "Bus stops")
})

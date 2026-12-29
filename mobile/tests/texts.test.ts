import assert from "node:assert/strict"
import { test } from "node:test"
import { explain, explainFields, setLocale, t, tn } from "../src/lib/i18n"
import am from "../src/locales/am"
import en, { type Key } from "../src/locales/en"

const keys = Object.keys(en) as Key[]
const slots = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map(([, name]) => name).sort()

test("both languages say everything and fill in the same things", () => {
  assert.deepEqual(Object.keys(am).sort(), [...keys].sort())
  for (const key of keys) {
    assert.ok(en[key].trim() && am[key].trim(), key)
    assert.deepEqual(slots(am[key]), slots(en[key]), key)
  }
})

test("counted texts come in pairs", () => {
  for (const key of keys) if (key.endsWith(".one")) assert.ok(key.replace(/\.one$/, ".many") in en, key)
  assert.equal(tn("tasks.open", 1), "1 open task")
  assert.equal(tn("tasks.open", 4), "4 open tasks")
})

test("problems are explained in the reader's language", () => {
  const unknown = { code: "SOMETHING_NEW", message: "The server's own words" }
  assert.equal(explain({ code: "BAD_CREDENTIALS" }), en["error.BAD_CREDENTIALS"])
  assert.equal(explain(unknown), unknown.message)
  setLocale("am")
  assert.equal(explain({ code: "BAD_CREDENTIALS" }), am["error.BAD_CREDENTIALS"])
  assert.equal(explain(unknown), am["error.FAILED"])
  assert.equal(t("home.hello", { name: "ሃና" }), am["home.hello"].replace("{name}", "ሃና"))
  setLocale("en")
})

test("problems with a field are explained in the reader's language too", () => {
  const typo = { code: "INVALID_INPUT", message: "Enter a valid email address", fields: { contact: "Enter a valid email address" } }
  const wrong = { code: "BAD_PASSWORD", fields: { currentPassword: "Not right" } }
  setLocale("am")
  assert.deepEqual(explainFields(typo), { contact: am["field.contact"] })
  assert.deepEqual(explainFields(wrong), { currentPassword: am["error.BAD_PASSWORD"] })
  assert.deepEqual(explainFields(null), {})
  setLocale("en")
})

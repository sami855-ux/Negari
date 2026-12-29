import { type Page, expect, photo, test } from "./people"

const near = () => ({ latitude: 8.965 + Math.random() * 0.05, longitude: 38.765 + Math.random() * 0.06 })

const post = async (page: Page, path: string, data: object) => {
  const response = await page.context().request.post(`/api${path}`, { data })
  expect(response.ok(), await response.text()).toBe(true)
  return (await response.json()).data
}

const send = (page: Page, title: string, extra = {}) =>
  post(page, "/reports", { title, description: "Two boards are missing and nails stick out.", ...near(), ...extra })

test("a job on hold tells the resident why it waits", async ({ as }) => {
  const [hana, dawit, abebe] = [await as("hana"), await as("dawit"), await as("abebe")]
  const { id } = await send(hana, `Cracked kerb ${Date.now()}`)
  const workers = await (await dawit.context().request.get("/api/users/workers")).json()
  const worker = workers.data.find(({ username }: { username: string }) => username === "Abebe Worku")
  await post(dawit, `/reports/${id}/verify`, {})
  await post(dawit, `/reports/${id}/assign`, { workerId: worker.id })

  await hana.goto(`/reports/${id}`)
  await abebe.goto(`/reports/${id}`)
  await abebe.getByRole("button", { name: "Start work" }).click()
  await abebe.getByRole("button", { name: "Put on hold" }).click()
  await abebe.getByRole("dialog").getByLabel("Reason").selectOption("WEATHER")
  await abebe.getByRole("dialog").getByRole("button", { name: "Put on hold" }).click()
  await expect(hana.getByText(/^On hold: /).first()).toBeVisible()

  await abebe.getByRole("button", { name: "Go on with the work" }).click()
  await expect(hana.getByText(/^On hold: /)).toHaveCount(1)

  await abebe.getByRole("button", { name: "Add a cost" }).click()
  const cost = abebe.getByRole("dialog")
  await cost.getByLabel("What was it for?").fill("Kerb stones")
  await cost.getByLabel("How much").fill("4")
  await cost.getByLabel(/Price for one/).fill("350")
  await cost.getByRole("button", { name: "Add cost" }).click()
  await expect(abebe.getByText("Kerb stones")).toBeVisible()
  await expect(abebe.getByText("1,400 birr").first()).toBeVisible()
  await expect(hana.getByText("Kerb stones")).toHaveCount(0)

  await abebe.getByRole("button", { name: "I can't do this" }).click()
  await abebe.getByRole("dialog").getByLabel("What stops you?").fill("It needs a machine that I don't have.")
  await abebe.getByRole("dialog").getByRole("button").last().click()
  await dawit.goto(`/reports/${id}`)
  await expect(dawit.getByRole("button", { name: "Give to a worker" })).toBeVisible()
})

test("a partner takes a job and finishes it through one link", async ({ as, page: partner }) => {
  const [hana, dawit] = [await as("hana"), await as("dawit")]
  const { id } = await send(hana, `Loose cover ${Date.now()}`)
  await post(dawit, `/reports/${id}/verify`, {})
  await dawit.goto(`/reports/${id}`)
  await dawit.getByRole("button", { name: "Give to a worker" }).click()
  const dialog = dawit.getByRole("dialog")
  await dialog.getByRole("button", { name: "Team or partner" }).click()
  await dialog.getByText("Water utility").click()
  await dialog.getByRole("button", { name: "Give it to them" }).click()
  const link = await dialog.getByText(/\/partner\//).innerText()

  await partner.goto(new URL(link).pathname)
  await partner.getByRole("button", { name: "Take the job" }).click()
  await partner.getByRole("dialog").getByLabel(/Your own number/).fill("WO-9001")
  await partner.getByRole("dialog").getByRole("button", { name: "Take the job" }).click()
  await expect(partner.getByText("You are on it.", { exact: true })).toBeVisible()
  await partner.getByRole("button", { name: "Mark as fixed" }).click()
  await partner.getByRole("dialog").getByLabel("What was done?").fill("The cover is bolted down again.")
  await partner.getByRole("dialog").locator("input[type=file]").setInputFiles(photo)
  await partner.getByRole("dialog").getByRole("button", { name: "Mark as fixed" }).click()
  await expect(partner.getByText("Fixed. Thank you.")).toBeVisible()

  await hana.goto(`/reports/${id}`)
  await expect(hana.getByRole("button", { name: "Yes, it's fixed" })).toBeVisible()
  await expect(hana.getByText(/WO-9001/).first()).toBeVisible()
})

test("two reports about the same thing become one", async ({ as }) => {
  const [hana, samuel, dawit] = [await as("hana"), await as("samuel"), await as("dawit")]
  const place = near()
  const stamp = Date.now()
  const categories = await (await hana.context().request.get("/api/categories")).json()
  const categoryId = categories.data.find(({ name }: { name: string }) => name === "Parks and trees").id
  const first = await send(hana, `Broken bench ${stamp}`, { ...place, categoryId })
  const second = await send(samuel, `Broken bench ${stamp + 1}`, { ...place, categoryId })
  await dawit.goto(`/reports/${second.id}`)
  await expect(dawit.getByRole("heading", { name: "The same problem?" })).toBeVisible()
  await dawit.getByRole("listitem").filter({ hasText: first.title }).getByRole("button", { name: "Join" }).click()
  await expect(dawit).toHaveURL(new RegExp(first.id))
  await samuel.goto(`/reports/${second.id}`)
  const joined = samuel.getByText(`You get every update of ${first.code}`)
  await expect(joined).toBeVisible()
  await dawit.goto(`/reports/${second.id}`)
  await dawit.getByRole("button", { name: "More" }).click()
  await dawit.getByRole("menuitem", { name: "Take it out again" }).click()
  await expect(joined).toHaveCount(0)
})

test("an emergency stays on top until somebody answers", async ({ as }) => {
  const [samuel, meron] = [await as("samuel"), await as("meron")]
  const title = `Loose cover ${Date.now()}`
  await meron.goto("/people")
  const { id } = await send(samuel, title, { isUrgent: true })
  const alert = meron.getByRole("list", { name: "Emergencies" }).getByRole("listitem").filter({ hasText: title })
  await expect(alert).toBeVisible()
  await alert.getByRole("button", { name: "I'm on it" }).click()
  await expect(alert).toHaveCount(0)
  await samuel.goto(`/reports/${id}`)
  await expect(samuel.getByText("Meron Tadesse").first()).toBeVisible()
})

test("planned work reaches the visitors of the site", async ({ as, page: visitor }) => {
  const meron = await as("meron")
  const title = `Road closed ${Date.now()}`
  await meron.goto("/planned")
  await meron.getByRole("button", { name: "Plan work" }).click()
  const dialog = meron.getByRole("dialog")
  await dialog.getByLabel("What is planned?").fill(title)
  await dialog.locator(".leaflet-container").click()
  await dialog.getByRole("button", { name: "Plan it and tell residents" }).click()
  await expect(meron.getByRole("button", { name: `More for ${title}` })).toBeVisible()
  const plans = async () => JSON.stringify((await (await visitor.request.get("/api/public/plans")).json()).data)
  expect(await plans()).toContain(title)
  await meron.getByRole("button", { name: `More for ${title}` }).click()
  await meron.getByRole("menuitem", { name: "Cancel it" }).click()
  await meron.getByRole("alertdialog").getByRole("button").last().click()
  await expect(meron.getByRole("button", { name: `More for ${title}` })).toHaveCount(0)
  await expect.poll(plans).not.toContain(title)
})

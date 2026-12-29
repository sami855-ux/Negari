import { expect, test } from "./people"

test("visitors sign in first and land where they wanted to go", async ({ page }) => {
  await page.goto("/reports?status=PENDING")
  await expect(page).toHaveURL(/\/login\?next=/)
  await page.getByLabel(/^Email/).fill("dawit@demo.negari.et")
  await page.getByLabel("Password", { exact: true }).fill("wrong-password")
  await page.getByRole("button", { name: "Sign in" }).click()
  await expect(page.getByRole("alert").filter({ hasText: /\w/ })).toBeVisible()
  await page.getByLabel("Password", { exact: true }).fill("Negari-demo-1")
  await page.getByRole("button", { name: "Sign in" }).click()
  await expect(page).toHaveURL(/\/reports\?status=PENDING/)
})

test("a new account waits for the code from the email", async ({ page }) => {
  await page.goto("/signup")
  await page.getByLabel("Name").fill("Sara Lemma")
  await page.getByLabel(/^Email/).fill(`sara.${Date.now()}@demo.negari.et`)
  await page.getByLabel("Password", { exact: true }).fill("Long-enough-1")
  await page.getByRole("button", { name: "Create account" }).click()
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible()
})

test("a phone number is enough for an account", async ({ page }) => {
  const number = `09${String(Date.now()).slice(-8)}`
  await page.goto("/signup")
  await page.getByLabel("Name").fill("Mimi Assefa")
  await page.getByLabel("Email or phone number").fill(number)
  await page.getByLabel("Password", { exact: true }).fill("Long-enough-1")
  await page.getByRole("button", { name: "Create account" }).click()
  await expect(page.getByRole("heading", { name: "Check your messages" })).toBeVisible()
  await page.getByLabel(/code/i).first().fill("000000")
  await expect(page.getByRole("alert").filter({ hasText: /\w/ })).toBeVisible()
})

test("each role sees its own menu", async ({ as }) => {
  const menus = {
    hana: ["Home", "My reports", "Around you", "Messages", "Notifications", "Help"],
    abebe: ["Today", "Tasks", "Map", "Messages", "Notifications", "Help"],
    dawit: ["Overview", "Reports", "Map", "Messages", "Notifications", "Planned work", "Trouble spots", "Costs", "Feedback", "On call", "Help"],
  }
  for (const [name, labels] of Object.entries(menus)) {
    const page = await as(name)
    await page.goto("/people")
    await expect(page).toHaveURL(/\/dashboard$/)
    for (const label of labels) await expect(page.getByRole("complementary").getByRole("link", { name: new RegExp(`^${label}`) })).toBeVisible()
    await expect(page.getByRole("complementary").getByRole("link", { name: "Setup" })).toHaveCount(0)
  }
})

test("an administrator decides what a role can do", async ({ as }) => {
  const [meron, selam] = [await as("meron"), await as("selam")]
  const toggle = meron.getByRole("switch", { name: "Officer: Send announcements" })
  await meron.goto("/permissions")
  await toggle.click()
  await expect(toggle).not.toBeChecked()
  await selam.goto("/notifications")
  await expect(selam.getByRole("heading", { name: "Notifications" })).toBeVisible()
  await expect(selam.getByRole("button", { name: "Announce" })).toHaveCount(0)
  await toggle.click()
  await expect(toggle).toBeChecked()
  await selam.reload()
  await expect(selam.getByRole("button", { name: "Announce" })).toBeVisible()
})

test("an administrator manages categories", async ({ as }) => {
  const page = await as("meron")
  const name = `Noise ${Date.now()}`
  await page.goto("/categories")
  await page.getByRole("button", { name: "Add category" }).click()
  await page.getByRole("dialog").getByLabel("Name").fill(name)
  await page.getByRole("dialog").getByRole("button", { name: /Add|Save/ }).click()
  await expect(page.getByText(name)).toBeVisible()
  await page.getByRole("button", { name: `Remove ${name}` }).click()
  await page.getByRole("alertdialog").getByRole("button", { name: "Remove" }).click()
  await expect(page.getByText(name)).toHaveCount(0)
})

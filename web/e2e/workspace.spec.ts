import { expect, test } from "./people"

test("the search finds a report by its words and opens it", async ({ as }) => {
  const page = await as("dawit")
  await page.goto("/dashboard")
  await expect(page.getByRole("heading", { name: "Due next" })).toBeVisible()
  await page.keyboard.press("Control+k")
  await page.keyboard.type("edna mall")
  await expect(page.getByRole("dialog").getByText("Deep pothole near Edna Mall")).toBeVisible()
  await page.keyboard.press("Enter")
  await expect(page.getByRole("heading", { name: "Deep pothole near Edna Mall" })).toBeVisible()
})

test("a report opens beside the list, and the list stays as it was", async ({ as }) => {
  const page = await as("dawit")
  await page.goto("/reports?status=RESOLVED")
  await page.getByRole("link", { name: /Loose electric wire/ }).click()
  const beside = page.getByRole("dialog")
  await expect(beside.getByRole("heading", { name: "Loose electric wire over the market" })).toBeVisible()
  await expect(page).toHaveURL(/open=/)
  await page.keyboard.press("k")
  await expect(beside.getByRole("heading", { name: "Loose electric wire over the market" })).toHaveCount(0)
  await page.keyboard.press("Escape")
  await expect(beside).toHaveCount(0)
  await expect(page).toHaveURL(/\/reports\?status=RESOLVED$/)
})

test("the menu stays folded after a reload", async ({ as }) => {
  const page = await as("abebe")
  await page.goto("/dashboard")
  await page.getByRole("button", { name: "Make the menu smaller" }).click()
  await expect(page.getByRole("button", { name: "Make the menu wider" })).toBeVisible()
  await page.reload()
  await expect(page.getByRole("button", { name: "Make the menu wider" })).toBeVisible()
  await expect(page.getByRole("complementary").getByRole("link", { name: "Messages" })).toBeVisible()
})

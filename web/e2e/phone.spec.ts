import { type Page, expect, test } from "./people"

const PAGES = {
  hana: ["/dashboard", "/reports", "/reports/new", "/map", "/messages", "/notifications", "/profile", "/help"],
  abebe: ["/dashboard", "/reports", "/map", "/messages"],
  dawit: ["/dashboard", "/reports", "/feedback", "/map", "/notifications", "/planned", "/trouble-spots", "/costs", "/on-call", "/profile"],
  meron: ["/dashboard", "/people", "/performance", "/categories", "/regions", "/teams", "/on-call", "/permissions", "/activity", "/settings"],
}

const fits = async (page: Page, path: string) => {
  const problems: string[] = []
  page.on("pageerror", (error) => problems.push(error.message))
  await page.goto(path)
  await expect(page.getByRole("heading").first()).toBeVisible()
  await expect(page.getByRole("status", { name: "Loading" })).toHaveCount(0)
  const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(extra, `${path} is too wide`).toBeLessThanOrEqual(0)
  expect(problems, path).toEqual([])
}

test("the public pages fit a phone", async ({ page }) => {
  for (const path of ["/", "/track?code=NG-00007", "/download", "/login", "/signup", "/forgot-password"]) await fits(page, path)
})

for (const [name, paths] of Object.entries(PAGES)) {
  test(`every page of ${name} fits a phone`, async ({ as }) => {
    const page = await as(name)
    for (const path of paths) await fits(page, path)
  })
}

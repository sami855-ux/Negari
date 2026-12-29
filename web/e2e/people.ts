import { type Browser, type BrowserContext, type Page, expect, test as base } from "@playwright/test"

const GRAY_SQUARE = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAMAAABEpIrGAAAAA1BMVEXf5OZS1D5yAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAE0lEQVQ4jWNgGAWjYBSMAgasAAAEIAABMVaGxQAAAABJRU5ErkJggg==",
  "base64"
)

export const photo = { name: "photo.png", mimeType: "image/png", buffer: GRAY_SQUARE }

const prepare = (context: BrowserContext) =>
  context.route(/tile\.openstreetmap\.org/, (route) => route.fulfill({ contentType: "image/png", body: GRAY_SQUARE }))

const signIn = async (browser: Browser, name: string, options = {}): Promise<Page> => {
  const context = await browser.newContext(options)
  await prepare(context)
  const page = await context.newPage()
  const response = await context.request.post("/api/auth/login", { data: { contact: `${name}@demo.negari.et`, password: "Negari-demo-1" } })
  expect(response.ok(), await response.text()).toBe(true)
  return page
}

export const test = base.extend<{ as: (name: string) => Promise<Page> }>({
  page: async ({ page, context }, provide) => {
    await prepare(context)
    await provide(page)
  },
  as: async ({ browser, contextOptions, baseURL, viewport, isMobile, hasTouch, userAgent }, provide) => {
    const open: Page[] = []
    await provide(async (name) => {
      const page = await signIn(browser, name, { ...contextOptions, baseURL, viewport, isMobile, hasTouch, userAgent })
      open.push(page)
      return page
    })
    await Promise.all(open.map((page) => page.context().close()))
  },
})

export { expect }
export type { Page }

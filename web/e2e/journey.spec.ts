import { expect, photo, test } from "./people"

test("a report travels from a resident to an officer, a worker and back", async ({ as, page: visitor }) => {
  const title = `Broken bench ${Date.now()}`
  const hana = await as("hana")
  await hana.goto("/reports/new")
  await hana.getByLabel("What is wrong?").fill(`${title}. Two boards are missing and nails stick out.`)
  await hana.locator("input[accept='image/*']").setInputFiles(photo)
  await expect(hana.getByRole("button", { name: "Add a video" })).toBeVisible()
  await hana.locator(".leaflet-container").click()
  await expect(hana.getByRole("button", { name: "The place you marked" })).toBeVisible()
  await hana.getByRole("button", { name: "Parks and trees" }).click()
  await hana.getByRole("button", { name: "Send report" }).click()
  await expect(hana.getByRole("heading", { name: "Thank you" })).toBeVisible()
  await hana.getByRole("link", { name: "Follow this report" }).click()
  await expect(hana.getByRole("heading", { name: title })).toBeVisible()
  await expect(hana.getByText("An officer will look at this soon.")).toBeVisible()
  const path = new URL(hana.url()).pathname
  const code = await hana.getByText(/^NG-\d{5}$/).first().innerText()

  const dawit = await as("dawit")
  await dawit.goto(path)
  await dawit.getByRole("button", { name: "Verify" }).click()
  await dawit.getByRole("dialog").getByRole("button", { name: "Verify" }).click()
  await dawit.getByRole("button", { name: "Give to a worker" }).click()
  await dawit.getByRole("dialog").getByText("Abebe Worku").click()
  await dawit.getByRole("dialog").getByRole("button", { name: "Give to a worker" }).click()
  await expect(dawit.getByText("Waiting for the worker to start.")).toBeVisible()

  const abebe = await as("abebe")
  await abebe.goto("/dashboard")
  await abebe.getByRole("link", { name: new RegExp(title) }).click()
  await abebe.getByRole("button", { name: "Start work" }).click()
  await abebe.getByRole("button", { name: "Mark as fixed" }).click()
  const result = abebe.getByRole("dialog")
  await result.getByLabel("What was done?").fill("New boards, sanded and painted.")
  await result.locator("input[type=file]").setInputFiles(photo)
  await result.getByRole("button", { name: "Mark as fixed" }).click()
  await expect(abebe.getByText("Waiting for the resident to confirm.")).toBeVisible()

  // Hana's page was open the whole time and has kept up by itself.
  await hana.getByRole("button", { name: "Yes, it's fixed" }).click()
  await hana.getByRole("dialog").getByRole("radio", { name: "5 stars" }).press("Space")
  await hana.getByRole("dialog").getByRole("button", { name: "Yes, it's fixed" }).click()
  await expect(hana.getByText("Fixed and confirmed. All done.")).toBeVisible()

  await visitor.goto(`/track?code=${code}`)
  await expect(visitor.getByText("Confirmed by the resident")).toBeVisible()
  await expect(visitor.getByText("Abebe")).toHaveCount(0)
})

test("messages arrive without a reload", async ({ as }) => {
  const [dawit, abebe] = [await as("dawit"), await as("abebe")]
  const text = `Is the lane open? ${Date.now()}`
  await abebe.goto("/messages")
  await abebe.getByRole("button", { name: /Dawit Bekele/ }).click()
  await dawit.goto("/messages")
  await dawit.getByRole("button", { name: /Abebe Worku/ }).click()
  await dawit.getByRole("textbox", { name: "Message" }).fill(text)
  await dawit.getByRole("textbox", { name: "Message" }).press("Enter")
  await expect(abebe.getByText(text).last()).toBeVisible()
})

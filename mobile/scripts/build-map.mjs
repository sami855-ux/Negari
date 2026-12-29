// Packs Leaflet and the map script into one page, so maps need no API key and load no code from the internet.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")
const read = (...path) => readFileSync(join(root, ...path), "utf8")

const styles = read("node_modules", "leaflet", "dist", "leaflet.css").replace(/url\([^)]*\)/g, "none")
const leaflet = read("node_modules", "leaflet", "dist", "leaflet.js").replace(/\/\/# sourceMappingURL.*/, "")
const page = read("scripts", "map-page.html")
  .replace("/* leaflet.css */", () => styles)
  .replace("/* leaflet.js */", () => leaflet.replaceAll("</script", "<\\/script"))

const target = join(root, "src", "components", "map", "page.generated.ts")
mkdirSync(dirname(target), { recursive: true })
writeFileSync(target, `export const mapPage = ${JSON.stringify(page)}\n`)

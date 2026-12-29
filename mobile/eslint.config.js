const { defineConfig } = require("eslint/config")
const expo = require("eslint-config-expo/flat")

module.exports = defineConfig([
  expo,
  { ignores: ["dist/*", ".expo/*", "android/*", "ios/*", "src/components/map/page.generated.ts"] },
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/components/icons.ts"],
    rules: { "no-restricted-imports": ["error", { paths: [{ name: "lucide-react-native", message: "Add the icon to components/icons.ts and import it from there." }] }] },
  },
])

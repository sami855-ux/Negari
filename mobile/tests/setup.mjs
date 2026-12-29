import { existsSync } from "node:fs"
import { registerHooks } from "node:module"
import { fileURLToPath } from "node:url"

// Lets Node load the app's own files: short imports get their ending, and phone parts get a small stand-in.
const source = new URL("../src/", import.meta.url)
const fakes = new URL("./fakes/", import.meta.url)
const FAKES = {
  "@react-native-async-storage/async-storage": "async-storage.ts",
  "expo-crypto": "crypto.ts",
  "expo-file-system": "file-system.ts",
  "expo-localization": "localization.ts",
}

registerHooks({
  resolve(specifier, context, next) {
    if (specifier in FAKES) return next(new URL(FAKES[specifier], fakes).href, context)
    const file = specifier.startsWith("@/") ? new URL(specifier.slice(2), source) : specifier.startsWith(".") && context.parentURL ? new URL(specifier, context.parentURL) : null
    if (file && existsSync(fileURLToPath(`${file.href}.ts`))) return next(`${file.href}.ts`, context)
    return next(specifier, context)
  },
})

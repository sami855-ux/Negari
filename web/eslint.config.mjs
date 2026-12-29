import next from "eslint-config-next/core-web-vitals"
import typescript from "eslint-config-next/typescript"

const config = [
  { ignores: [".next/**", "next-env.d.ts", "test-results/**", "playwright-report/**"] },
  ...next,
  ...typescript,
  {
    rules: {
      // Photos come from people's uploads on a host that differs per installation.
      "@next/next/no-img-element": "off",
    },
  },
]

export default config

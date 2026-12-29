import type { NextConfig } from "next"

const api = process.env.API_URL ?? "http://localhost:5000"

const config: NextConfig = {
  poweredByHeader: false,
  agentRules: false,
  devIndicators: false,
  experimental: { agentUpgrade: false },
  // Browsers talk to this site only, so the session cookie stays first party.
  rewrites: async () => [{ source: "/api/:path*", destination: `${api}/api/:path*` }],
  redirects: async () => [
    { source: "/official/:path*", destination: "/dashboard", permanent: false },
    { source: "/admin/:path*", destination: "/dashboard", permanent: false },
  ],
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "Content-Security-Policy", value: "base-uri 'self'; object-src 'none'; frame-ancestors 'none'" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(self), geolocation=(self), microphone=(self)" },
      ],
    },
  ],
}

export default config

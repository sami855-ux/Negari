import type { MetadataRoute } from "next"

const robots = (): MetadataRoute.Robots => ({
  rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/reset-password/", "/reports", "/dashboard", "/people", "/messages"] },
})

export default robots

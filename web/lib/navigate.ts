// A full page load, so nothing from the last person's session stays in memory.
export const loadPage = (path: string) => window.location.assign(path)

/** Only paths on this site, so a link can't send someone elsewhere after they sign in. */
export const safePath = (value: unknown) => (typeof value === "string" && /^\/(?![/\\])/.test(value) ? value : "/dashboard")

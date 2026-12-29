import { type NextRequest, NextResponse } from "next/server"

/** Remembers where a signed out visitor wanted to go. The API and requireMe do the real checks. */
const proxy = (request: NextRequest) => {
  if (request.cookies.has("token")) return NextResponse.next()
  const { pathname, search } = request.nextUrl
  const login = new URL("/login", request.url)
  if (pathname !== "/dashboard") login.searchParams.set("next", pathname + search)
  return NextResponse.redirect(login)
}

export default proxy

export const config = {
  matcher: [
    "/(dashboard|reports|map|messages|notifications|feedback|people|performance|categories|regions|permissions|activity|settings|profile|help|teams|on-call|planned|trouble-spots|costs)/:path*",
  ],
}

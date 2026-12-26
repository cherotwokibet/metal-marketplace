import { cookies, headers } from "next/headers"
import { type NextRequest, NextResponse } from "next/server"
import { backendHeaders, backendUrl, TOKEN_COOKIE } from "@/lib/server"

/** Only these go through, so this route can't be used to reach the rest of the backend. */
const ALLOWED = /^(price|phone\/(request|verify)|me\/(place|orders|quote-requests|quotes|uploads|site-jobs)(\/[A-Za-z0-9_-]+){0,2})$/

async function forward(req: NextRequest, path: string[]) {
  const target = path.join("/")
  if (!ALLOWED.test(target)) return NextResponse.json({ message: "Not found" }, { status: 404 })
  const jar = await cookies()
  const token = jar.get(TOKEN_COOKIE)?.value
  const incoming = await headers()
  // A video is passed on as it arrives, so a few at once don't fill the memory.
  const video = target === "me/uploads/video"
  const res = await fetch(`${backendUrl()}/store/metal/${target}`, {
    method: req.method,
    headers: {
      ...backendHeaders(),
      ...(video ? { "Content-Type": "application/octet-stream", "Content-Length": incoming.get("content-length") ?? "" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      "x-storefront-secret": process.env.STOREFRONT_SECRET ?? "",
      "x-visitor-ip": incoming.get("x-real-ip") ?? incoming.get("x-forwarded-for")?.split(",")[0].trim() ?? "",
    },
    body: req.method === "POST" ? (video ? req.body : await req.text()) : undefined,
    cache: "no-store",
    ...(video ? { duplex: "half" } : {}),
  }).catch(() => null)
  if (!res) return NextResponse.json({ message: "The shop is offline for a moment. Try again shortly." }, { status: 502 })
  const data = await res.json().catch(() => ({ message: "Something went wrong. Try again." }))

  // The token stays in a cookie that page scripts can't read.
  if (target === "phone/verify" && res.ok) {
    jar.set(TOKEN_COOKIE, data.token, {
      httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" && !process.env.ALLOW_HTTP, path: "/", maxAge: 30 * 86_400,
    })
    return NextResponse.json({ buyer: data.buyer })
  }
  if (res.status === 401 && token) jar.delete(TOKEN_COOKIE)
  return NextResponse.json(data, { status: res.status })
}

type Context = { params: Promise<{ path: string[] }> }

export async function GET(req: NextRequest, { params }: Context) {
  return forward(req, (await params).path)
}

export async function POST(req: NextRequest, { params }: Context) {
  // SameSite cookies stop most cross-site posts; the origin check stops the rest.
  const origin = req.headers.get("origin")
  if (origin && new URL(origin).host !== req.headers.get("host")) {
    return NextResponse.json({ message: "Not allowed" }, { status: 403 })
  }
  return forward(req, (await params).path)
}

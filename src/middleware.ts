import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/session";

// Keep middleware edge-safe: `jose` is WebCrypto based, so do not import
// node-only modules here. Runtime is pinned to nodejs because AUTH_SECRET is
// read from the process environment at request time.
export const runtime = "nodejs";

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/portfolio",
  "/risk",
  "/field",
  "/agent",
  "/digital",
  "/payments",
  "/sentiment",
  "/compliance",
  "/notifications",
  "/audit",
  "/applications",
  "/borrower",
];

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const session = token ? await verifySession(token) : null;

  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );

  if (isProtected && !session) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    url.searchParams.set("next", `${pathname}${search}`);
    url.searchParams.set("expired", "1");
    return NextResponse.redirect(url);
  }

  const ROLE_ROUTES: { prefix: string; roles: string[] }[] = [
    { prefix: "/digital", roles: ["L2_MANAGER", "L1_MANAGER", "EXECUTIVE"] },
    { prefix: "/compliance", roles: ["L2_MANAGER", "L1_MANAGER", "EXECUTIVE"] },
    { prefix: "/audit", roles: ["L2_MANAGER", "L1_MANAGER", "EXECUTIVE"] },
    { prefix: "/applications", roles: ["L2_MANAGER", "L1_MANAGER", "EXECUTIVE"] },
    { prefix: "/borrower", roles: ["BORROWER"] },
  ];

  if (session) {
    const restricted = ROLE_ROUTES.find(
      (route) => pathname === route.prefix || pathname.startsWith(`${route.prefix}/`)
    );
    if (restricted && !restricted.roles.includes(session.role)) {
      // Never redirect a role into a page that also blocks it: a BORROWER
      // hitting /borrower would be redirected onto itself forever.
      const canFallback = session.role !== "BORROWER";
      const url = request.nextUrl.clone();
      url.pathname = canFallback ? "/dashboard" : "/login";
      url.search = "";
      if (canFallback) url.searchParams.set("denied", restricted.prefix.replace("/", ""));
      return NextResponse.redirect(url);
    }
  }

  if (pathname === "/login" && session) {
    const url = request.nextUrl.clone();
    url.pathname = session.role === "BORROWER" ? "/borrower" : "/dashboard";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/portfolio/:path*",
    "/risk/:path*",
    "/field/:path*",
    "/agent/:path*",
    "/digital/:path*",
    "/payments/:path*",
    "/sentiment/:path*",
    "/compliance/:path*",
    "/notifications/:path*",
    "/audit/:path*",
    "/applications/:path*",
    "/borrower/:path*",
    "/login",
  ],
};

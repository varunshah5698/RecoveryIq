import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/session";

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
  ];

  if (session) {
    const restricted = ROLE_ROUTES.find(
      (route) => pathname === route.prefix || pathname.startsWith(`${route.prefix}/`)
    );
    if (restricted && !restricted.roles.includes(session.role)) {
      const url = request.nextUrl.clone();
      url.pathname = "/dashboard";
      url.search = "";
      url.searchParams.set("denied", restricted.prefix.replace("/", ""));
      return NextResponse.redirect(url);
    }
  }

  if (pathname === "/login" && session) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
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
    "/login",
  ],
};

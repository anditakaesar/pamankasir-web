import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import { authConfig } from "@/lib/auth.config";

const { auth } = NextAuth(authConfig);

const PROTECTED_PREFIXES = [
  "/kasir",
  "/pesanan",
  "/menu",
  "/pengaturan",
  "/sales",
];

function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export const proxy = auth((request) => {
  const { pathname, search } = request.nextUrl;
  const isLoggedIn = Boolean(
    request.auth?.user?.id && request.auth?.user?.storeId,
  );

  if (pathname === "/masuk" && isLoggedIn) {
    return NextResponse.redirect(new URL("/kasir", request.nextUrl));
  }

  if (isProtectedPath(pathname) && !isLoggedIn) {
    const loginUrl = new URL("/masuk", request.nextUrl);
    loginUrl.searchParams.set("callbackUrl", `${pathname}${search}`);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    "/((?!api/auth|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};

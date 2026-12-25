import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import { authConfig, STORE_PROTECTED_PREFIXES } from "@/lib/auth.config";
import { isSameOriginMutation } from "@/lib/security/csrf";

const { auth } = NextAuth(authConfig);

function isAdminPath(pathname: string): boolean {
  return pathname === "/admin" || pathname.startsWith("/admin/");
}

function isStorePath(pathname: string): boolean {
  return STORE_PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export const proxy = auth((request) => {
  const { pathname, search } = request.nextUrl;

  if (pathname.startsWith("/api/") && !isSameOriginMutation(request)) {
    return NextResponse.json(
      { error: "Permintaan lintas situs ditolak." },
      { status: 403 },
    );
  }

  const user = request.auth?.user;
  const isSuperAdmin = Boolean(user?.id && user.isSuperAdmin === true);
  const isStoreUser = Boolean(
    user?.id && user.isSuperAdmin === false && user.storeId,
  );

  // /masuk redirect is handled authoritatively in MasukPage (Server Component)
  // so deactivated users/stores never hit a proxy <-> page redirect loop.
  if (isAdminPath(pathname)) {
    if (!user?.id) {
      const loginUrl = new URL("/masuk", request.nextUrl);
      loginUrl.searchParams.set("callbackUrl", `${pathname}${search}`);
      return NextResponse.redirect(loginUrl);
    }
    if (!isSuperAdmin) {
      return NextResponse.redirect(new URL("/", request.nextUrl));
    }
  }

  if (isStorePath(pathname)) {
    if (!user?.id) {
      const loginUrl = new URL("/masuk", request.nextUrl);
      loginUrl.searchParams.set("callbackUrl", `${pathname}${search}`);
      return NextResponse.redirect(loginUrl);
    }
    if (isSuperAdmin) {
      return NextResponse.redirect(new URL("/admin/stores", request.nextUrl));
    }
    if (!isStoreUser) {
      const loginUrl = new URL("/masuk", request.nextUrl);
      loginUrl.searchParams.set("callbackUrl", `${pathname}${search}`);
      return NextResponse.redirect(loginUrl);
    }
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    "/((?!api/auth|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};

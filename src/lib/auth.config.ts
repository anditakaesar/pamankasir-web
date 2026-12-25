import type { NextAuthConfig } from "next-auth";

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
const TWELVE_HOURS_MS = 12 * 60 * 60 * 1000;

const STORE_PROTECTED_PREFIXES = [
  "/kasir",
  "/pesanan",
  "/menu",
  "/pengaturan",
  "/sales",
  "/no-access",
];

function matchesPrefix(pathname: string, prefixes: string[]): boolean {
  return prefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export const authConfig = {
  pages: {
    signIn: "/masuk",
  },
  session: {
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60,
  },
  // Populated in src/lib/auth.ts (Node runtime) so src/proxy.ts stays lightweight
  providers: [],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        const rememberMe = user.rememberMe ?? true;
        token.id = user.id;
        token.isSuperAdmin = Boolean(user.isSuperAdmin);
        token.storeId = user.isSuperAdmin ? undefined : user.storeId;
        token.rememberMe = rememberMe;
        token.expiresAt =
          Date.now() + (rememberMe ? THIRTY_DAYS_MS : TWELVE_HOURS_MS);
        return token;
      }

      // Invalidate legacy pre-M9 tokens missing the isSuperAdmin boolean
      if (typeof token.isSuperAdmin !== "boolean") {
        return null;
      }

      if (typeof token.expiresAt === "number" && Date.now() > token.expiresAt) {
        return null;
      }

      return token;
    },
    session({ session, token }) {
      if (token.id && typeof token.isSuperAdmin === "boolean") {
        session.user.id = token.id;
        session.user.isSuperAdmin = token.isSuperAdmin;
        session.user.storeId = token.isSuperAdmin ? undefined : token.storeId;
      }
      return session;
    },
    authorized({ auth, request }) {
      const { pathname } = request.nextUrl;
      if (pathname.startsWith("/masuk")) {
        return true;
      }

      const isAdminRoute =
        pathname === "/admin" || pathname.startsWith("/admin/");
      if (isAdminRoute) {
        return Boolean(auth?.user?.id && auth.user.isSuperAdmin === true);
      }

      if (matchesPrefix(pathname, STORE_PROTECTED_PREFIXES)) {
        return Boolean(
          auth?.user?.id &&
          auth.user.isSuperAdmin === false &&
          auth.user.storeId,
        );
      }

      return true;
    },
  },
} satisfies NextAuthConfig;

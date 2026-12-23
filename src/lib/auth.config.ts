import type { NextAuthConfig } from "next-auth";

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
const TWELVE_HOURS_MS = 12 * 60 * 60 * 1000;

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
        token.storeId = user.storeId;
        token.role = user.role;
        token.rememberMe = rememberMe;
        token.expiresAt =
          Date.now() + (rememberMe ? THIRTY_DAYS_MS : TWELVE_HOURS_MS);
        return token;
      }

      if (typeof token.expiresAt === "number" && Date.now() > token.expiresAt) {
        return null;
      }

      return token;
    },
    session({ session, token }) {
      if (token.id && token.storeId && token.role) {
        session.user.id = token.id;
        session.user.storeId = token.storeId;
        session.user.role = token.role;
      }
      return session;
    },
    authorized({ auth, request }) {
      const { pathname } = request.nextUrl;
      const isLoggedIn = Boolean(auth?.user?.id && auth?.user?.storeId);

      if (pathname.startsWith("/masuk")) {
        return true;
      }

      const protectedPrefixes = [
        "/kasir",
        "/pesanan",
        "/menu",
        "/pengaturan",
        "/sales",
      ];
      const isProtected = protectedPrefixes.some(
        (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
      );

      if (isProtected) {
        return isLoggedIn;
      }

      return true;
    },
  },
} satisfies NextAuthConfig;

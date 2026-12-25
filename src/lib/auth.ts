import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { z } from "zod";
import { authConfig } from "@/lib/auth.config";
import { prisma } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/password";
import {
  createLockoutLimiter,
  extractClientIp,
} from "@/lib/security/rate-limit";

const MAX_LOGIN_PASSWORD_LENGTH = 128;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;

class RateLimitedError extends CredentialsSignin {
  code = "rate_limited";
}

const globalForRateLimit = globalThis as typeof globalThis & {
  __pamanKasirIpLoginLimiter?: ReturnType<typeof createLockoutLimiter>;
  __pamanKasirAccountLoginLimiter?: ReturnType<typeof createLockoutLimiter>;
};

const ipLoginLimiter = (globalForRateLimit.__pamanKasirIpLoginLimiter ??=
  createLockoutLimiter({
    maxFailures: 20,
    windowMs: LOGIN_WINDOW_MS,
    baseLockMs: 60 * 1000,
    maxLockMs: 15 * 60 * 1000,
  }));

const accountLoginLimiter =
  (globalForRateLimit.__pamanKasirAccountLoginLimiter ??= createLockoutLimiter({
    maxFailures: 5,
    windowMs: LOGIN_WINDOW_MS,
    baseLockMs: 60 * 1000,
    maxLockMs: 15 * 60 * 1000,
  }));

let dummyPasswordHashPromise: Promise<string> | null = null;
function getDummyPasswordHash(): Promise<string> {
  if (!dummyPasswordHashPromise) {
    dummyPasswordHashPromise = hashPassword("paman-kasir-timing-equalization");
  }
  return dummyPasswordHashPromise;
}

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  password: z.string().min(1).max(MAX_LOGIN_PASSWORD_LENGTH),
  rememberMe: z
    .union([
      z.boolean(),
      z.literal("true"),
      z.literal("false"),
      z.literal("on"),
    ])
    .optional()
    .transform((v) => v === true || v === "true" || v === "on"),
});

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  // Note: Attach PrismaAdapter(prisma) and Google provider here when enabling
  // Google SSO post-MVP. The Account/Session/VerificationToken tables already exist.
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Kata Sandi", type: "password" },
        rememberMe: { label: "Tetap masuk", type: "text" },
      },
      async authorize(rawCredentials, request) {
        const parsed = loginSchema.safeParse(rawCredentials);
        if (!parsed.success) return null;

        const email = parsed.data.email.trim().toLowerCase();
        const ip = extractClientIp(request.headers);
        const accountKey = `${ip}:${email}`;

        const ipCheck = ipLoginLimiter.check(ip);
        const accountCheck = accountLoginLimiter.check(accountKey);
        if (!ipCheck.allowed || !accountCheck.allowed) {
          console.warn("[auth] Login rate-limited", {
            ip,
            email,
            retryAfterSec: Math.max(
              ipCheck.retryAfterSec,
              accountCheck.retryAfterSec,
            ),
          });
          throw new RateLimitedError();
        }

        const recordFailedAttempt = (reason: string) => {
          const ipRes = ipLoginLimiter.recordFailure(ip);
          const acctRes = accountLoginLimiter.recordFailure(accountKey);
          console.warn("[auth] Login failed", {
            ip,
            email,
            reason,
            locked: !ipRes.allowed || !acctRes.allowed,
          });
        };

        const user = await prisma.user.findUnique({
          where: { email },
          select: {
            id: true,
            email: true,
            name: true,
            image: true,
            passwordHash: true,
            isSuperAdmin: true,
            isActive: true,
            membership: {
              select: {
                storeId: true,
                isActive: true,
                store: {
                  select: {
                    isActive: true,
                  },
                },
              },
            },
          },
        });

        if (!user || !user.passwordHash || !user.isActive) {
          // Equalize timing against missing/inactive users
          await verifyPassword(
            await getDummyPasswordHash(),
            parsed.data.password,
          );
          recordFailedAttempt("user_missing_or_inactive");
          return null;
        }

        if (!user.isSuperAdmin) {
          if (
            !user.membership ||
            !user.membership.isActive ||
            !user.membership.store.isActive
          ) {
            await verifyPassword(
              await getDummyPasswordHash(),
              parsed.data.password,
            );
            recordFailedAttempt("membership_or_store_inactive");
            return null;
          }
        }

        const isValid = await verifyPassword(
          user.passwordHash,
          parsed.data.password,
        );
        if (!isValid) {
          recordFailedAttempt("invalid_password");
          return null;
        }

        accountLoginLimiter.reset(accountKey);

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          image: user.image,
          isSuperAdmin: user.isSuperAdmin,
          storeId: user.isSuperAdmin ? undefined : user.membership?.storeId,
          rememberMe: parsed.data.rememberMe,
        };
      },
    }),
  ],
});

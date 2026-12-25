import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { z } from "zod";
import { authConfig } from "@/lib/auth.config";
import { prisma } from "@/lib/db";
import { verifyPassword } from "@/lib/password";

const loginSchema = z.object({
  email: z.email(),
  password: z.string().min(1),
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
      async authorize(rawCredentials) {
        const parsed = loginSchema.safeParse(rawCredentials);
        if (!parsed.success) return null;

        const email = parsed.data.email.trim().toLowerCase();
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

        if (!user || !user.passwordHash || !user.isActive) return null;

        if (!user.isSuperAdmin) {
          if (
            !user.membership ||
            !user.membership.isActive ||
            !user.membership.store.isActive
          ) {
            return null;
          }
        }

        const isValid = await verifyPassword(
          user.passwordHash,
          parsed.data.password,
        );
        if (!isValid) return null;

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

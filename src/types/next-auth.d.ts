import type { UserRole } from "@prisma/client";
import type { DefaultSession } from "next-auth";
import "next-auth/jwt";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      storeId: string;
      role: UserRole;
    } & DefaultSession["user"];
  }

  interface User {
    storeId: string;
    role: UserRole;
    rememberMe?: boolean;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id?: string;
    storeId?: string;
    role?: UserRole;
    rememberMe?: boolean;
    expiresAt?: number;
  }
}

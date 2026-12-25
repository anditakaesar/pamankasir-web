import type { DefaultSession } from "next-auth";
import "next-auth/jwt";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      isSuperAdmin: boolean;
      storeId?: string;
    } & DefaultSession["user"];
  }

  interface User {
    isSuperAdmin: boolean;
    storeId?: string;
    rememberMe?: boolean;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id?: string;
    isSuperAdmin?: boolean;
    storeId?: string;
    rememberMe?: boolean;
    expiresAt?: number;
  }
}

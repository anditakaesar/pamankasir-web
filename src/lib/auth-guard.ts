import type { UserRole } from "@prisma/client";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";

export interface SessionContext {
  userId: string;
  storeId: string;
  role: UserRole;
  email: string;
  name: string | null;
}

export async function requireApiSession(): Promise<SessionContext | null> {
  const session = await auth();
  if (!session?.user?.id || !session.user.storeId || !session.user.role) {
    return null;
  }

  return {
    userId: session.user.id,
    storeId: session.user.storeId,
    role: session.user.role,
    email: session.user.email ?? "",
    name: session.user.name ?? null,
  };
}

export async function requireSession(): Promise<SessionContext> {
  const ctx = await requireApiSession();
  if (!ctx) {
    redirect("/masuk");
  }
  return ctx;
}

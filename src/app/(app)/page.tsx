import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  getFirstAllowedStoreRoute,
  resolveStoreAccess,
} from "@/lib/rbac/service";

export default async function HomePage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/masuk");
  }

  if (session.user.isSuperAdmin === true) {
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { isActive: true, isSuperAdmin: true },
    });
    if (!user || !user.isActive || !user.isSuperAdmin) {
      redirect("/masuk");
    }
    redirect("/admin/stores");
  }

  const access = await resolveStoreAccess(session.user.id);
  if (!access) {
    redirect("/masuk");
  }

  const target = getFirstAllowedStoreRoute(access.permissions);
  redirect(target ?? "/no-access");
}

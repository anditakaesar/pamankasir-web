import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { cache } from "react";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import type { PermissionCode } from "@/lib/rbac/permissions";
import {
  hasAnyPermission,
  resolveStoreAccess,
  type RoleSummary,
} from "@/lib/rbac/service";

export interface SuperAdminContext {
  userId: string;
  email: string;
  name: string | null;
  isSuperAdmin: true;
}

export interface StoreSessionContext {
  userId: string;
  storeId: string;
  storeName: string;
  email: string;
  name: string | null;
  roles: RoleSummary[];
  permissions: Set<PermissionCode>;
  isOwner: boolean;
}

export type RequiredPermission = PermissionCode | readonly PermissionCode[];

function toPermissionList(
  required: RequiredPermission,
): readonly PermissionCode[] {
  return typeof required === "string" ? [required] : required;
}

export function unauthorizedResponse() {
  return NextResponse.json(
    { error: "Sesi tidak valid. Silakan masuk kembali." },
    { status: 401 },
  );
}

export function forbiddenResponse(
  message = "Anda tidak memiliki izin untuk melakukan tindakan ini.",
) {
  return NextResponse.json({ error: message }, { status: 403 });
}

const getSession = cache(() => auth());

const loadSuperAdminContext = cache(
  async (): Promise<SuperAdminContext | null> => {
    const session = await getSession();
    if (!session?.user?.id || session.user.isSuperAdmin !== true) {
      return null;
    }

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        id: true,
        email: true,
        name: true,
        isSuperAdmin: true,
        isActive: true,
      },
    });

    if (!user || !user.isActive || !user.isSuperAdmin) {
      return null;
    }

    return {
      userId: user.id,
      email: user.email,
      name: user.name,
      isSuperAdmin: true,
    };
  },
);

const loadStoreSessionContext = cache(
  async (): Promise<StoreSessionContext | null> => {
    const session = await getSession();
    if (
      !session?.user?.id ||
      session.user.isSuperAdmin !== false ||
      !session.user.storeId
    ) {
      return null;
    }

    const access = await resolveStoreAccess(session.user.id);
    if (!access) {
      return null;
    }

    return {
      userId: session.user.id,
      storeId: access.storeId,
      storeName: access.storeName,
      email: session.user.email ?? "",
      name: session.user.name ?? null,
      roles: access.roles,
      permissions: access.permissions,
      isOwner: access.isOwner,
    };
  },
);

export async function requireApiSuperAdmin(): Promise<SuperAdminContext | null> {
  return loadSuperAdminContext();
}

export async function requireApiSuperAdminGuard(): Promise<
  | { session: SuperAdminContext; errorResponse: null }
  | { session: null; errorResponse: NextResponse }
> {
  const rawSession = await getSession();
  if (!rawSession?.user?.id) {
    return { session: null, errorResponse: unauthorizedResponse() };
  }
  if (rawSession.user.isSuperAdmin !== true) {
    return { session: null, errorResponse: forbiddenResponse() };
  }

  const ctx = await loadSuperAdminContext();
  if (!ctx) {
    return { session: null, errorResponse: unauthorizedResponse() };
  }

  return { session: ctx, errorResponse: null };
}

export async function requireSuperAdmin(): Promise<SuperAdminContext> {
  const rawSession = await getSession();
  if (!rawSession?.user?.id) {
    redirect("/masuk");
  }
  if (rawSession.user.isSuperAdmin !== true) {
    redirect("/");
  }

  const ctx = await loadSuperAdminContext();
  if (!ctx) {
    redirect("/masuk");
  }
  return ctx;
}

export async function requireApiStoreSession(): Promise<StoreSessionContext | null> {
  return loadStoreSessionContext();
}

export async function requireApiPermission(
  required: RequiredPermission,
): Promise<
  | { session: StoreSessionContext; errorResponse: null }
  | { session: null; errorResponse: NextResponse }
> {
  const rawSession = await getSession();
  if (!rawSession?.user?.id) {
    return { session: null, errorResponse: unauthorizedResponse() };
  }
  if (rawSession.user.isSuperAdmin === true) {
    return {
      session: null,
      errorResponse: forbiddenResponse(
        "Akun Super Admin tidak memiliki akses ke data operasional toko.",
      ),
    };
  }

  const ctx = await loadStoreSessionContext();
  if (!ctx) {
    return { session: null, errorResponse: unauthorizedResponse() };
  }

  const requiredCodes = toPermissionList(required);
  if (!hasAnyPermission(ctx.permissions, requiredCodes)) {
    return { session: null, errorResponse: forbiddenResponse() };
  }

  return { session: ctx, errorResponse: null };
}

export async function requireStoreSession(): Promise<StoreSessionContext> {
  const rawSession = await getSession();
  if (!rawSession?.user?.id) {
    redirect("/masuk");
  }
  if (rawSession.user.isSuperAdmin === true) {
    redirect("/admin/stores");
  }

  const ctx = await loadStoreSessionContext();
  if (!ctx) {
    redirect("/masuk");
  }
  return ctx;
}

export async function checkPagePermission(
  required: RequiredPermission,
): Promise<
  | { allowed: true; session: StoreSessionContext }
  | { allowed: false; session: StoreSessionContext }
> {
  const session = await requireStoreSession();
  const requiredCodes = toPermissionList(required);
  return {
    allowed: hasAnyPermission(session.permissions, requiredCodes),
    session,
  };
}

import { Prisma } from "@prisma/client";
import { NextResponse, type NextRequest } from "next/server";
import { listAdminRoles } from "@/lib/admin/queries";
import { requireApiSuperAdminGuard } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import { isPermissionCode } from "@/lib/rbac/permissions";
import { adminCreateRoleSchema } from "@/lib/rbac/schemas";

export async function GET(request: NextRequest) {
  const guard = await requireApiSuperAdminGuard();
  if (guard.errorResponse) {
    return guard.errorResponse;
  }

  const storeId = request.nextUrl.searchParams.get("storeId") || undefined;
  const roles = await listAdminRoles({ storeId });
  return NextResponse.json(roles, { status: 200 });
}

export async function POST(request: NextRequest) {
  const guard = await requireApiSuperAdminGuard();
  if (guard.errorResponse) {
    return guard.errorResponse;
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Format data peran tidak valid." },
      { status: 400 },
    );
  }

  const parsed = adminCreateRoleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Data peran tidak valid.",
        issues: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  const input = parsed.data;
  const [store, permissions] = await Promise.all([
    prisma.store.findUnique({
      where: { id: input.storeId },
      select: { id: true, name: true },
    }),
    prisma.permission.findMany({
      where: { code: { in: input.permissionCodes } },
      select: { id: true, code: true },
    }),
  ]);

  if (!store) {
    return NextResponse.json(
      { error: "Toko tidak ditemukan." },
      { status: 404 },
    );
  }

  try {
    const created = await prisma.role.create({
      data: {
        storeId: store.id,
        name: input.name,
        isSystem: false,
        systemKey: null,
        permissions: {
          createMany: {
            data: permissions.map((p) => ({ permissionId: p.id })),
            skipDuplicates: true,
          },
        },
      },
      select: {
        id: true,
        storeId: true,
        name: true,
        isSystem: true,
        systemKey: true,
        createdAt: true,
        permissions: {
          select: { permission: { select: { code: true } } },
        },
        _count: { select: { userRoles: true } },
      },
    });

    return NextResponse.json(
      {
        id: created.id,
        storeId: created.storeId,
        storeName: store.name,
        name: created.name,
        isSystem: created.isSystem,
        systemKey: created.systemKey,
        permissionCodes: created.permissions
          .map((rp) => rp.permission.code)
          .filter(isPermissionCode),
        memberCount: created._count.userRoles,
        createdAt: created.createdAt.toISOString(),
      },
      { status: 201 },
    );
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "Nama peran sudah digunakan di toko ini." },
        { status: 409 },
      );
    }
    throw error;
  }
}

import { Prisma } from "@prisma/client";
import { NextResponse, type NextRequest } from "next/server";
import { listAdminUsers } from "@/lib/admin/queries";
import { requireApiSuperAdminGuard } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { adminCreateUserSchema } from "@/lib/rbac/schemas";

export async function GET(request: NextRequest) {
  const guard = await requireApiSuperAdminGuard();
  if (guard.errorResponse) {
    return guard.errorResponse;
  }

  const sp = request.nextUrl.searchParams;
  const users = await listAdminUsers({
    storeId: sp.get("storeId") || undefined,
    search: sp.get("search") || undefined,
  });

  return NextResponse.json(users, { status: 200 });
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
      { error: "Format data pengguna tidak valid." },
      { status: 400 },
    );
  }

  const parsed = adminCreateUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Data pengguna tidak valid.",
        issues: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  const input = parsed.data;
  const [store, roles, existingEmail] = await Promise.all([
    prisma.store.findUnique({
      where: { id: input.storeId },
      select: { id: true, name: true, isActive: true },
    }),
    prisma.role.findMany({
      where: {
        storeId: input.storeId,
        id: { in: input.roleIds },
      },
      select: { id: true, name: true, isSystem: true, systemKey: true },
    }),
    prisma.user.findUnique({
      where: { email: input.email },
      select: { id: true },
    }),
  ]);

  if (!store) {
    return NextResponse.json(
      { error: "Toko tidak ditemukan." },
      { status: 404 },
    );
  }
  if (existingEmail) {
    return NextResponse.json(
      { error: "Email sudah terdaftar." },
      { status: 409 },
    );
  }
  if (roles.length !== input.roleIds.length) {
    return NextResponse.json(
      { error: "Sebagian peran tidak valid untuk toko yang dipilih." },
      { status: 400 },
    );
  }

  const passwordHash = await hashPassword(input.password);

  try {
    const created = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name: input.name,
          email: input.email,
          passwordHash,
          isSuperAdmin: false,
          isActive: true,
        },
        select: {
          id: true,
          name: true,
          email: true,
          isActive: true,
          createdAt: true,
        },
      });

      await tx.storeMembership.create({
        data: {
          storeId: store.id,
          userId: user.id,
          isActive: true,
        },
      });

      await tx.userStoreRole.createMany({
        data: roles.map((role) => ({
          storeId: store.id,
          userId: user.id,
          roleId: role.id,
        })),
      });

      return {
        id: user.id,
        name: user.name,
        email: user.email,
        isActive: user.isActive,
        storeId: store.id,
        storeName: store.name,
        storeIsActive: store.isActive,
        membershipIsActive: true,
        roles,
        createdAt: user.createdAt.toISOString(),
      };
    });

    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "Email sudah terdaftar." },
        { status: 409 },
      );
    }
    throw error;
  }
}

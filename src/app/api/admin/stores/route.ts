import { Prisma } from "@prisma/client";
import { NextResponse, type NextRequest } from "next/server";
import { listAdminStores } from "@/lib/admin/queries";
import { requireApiSuperAdminGuard } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { seedStoreDefaultRoles } from "@/lib/rbac/permissions";
import { createStoreSchema } from "@/lib/rbac/schemas";

export async function GET() {
  const guard = await requireApiSuperAdminGuard();
  if (guard.errorResponse) {
    return guard.errorResponse;
  }

  const stores = await listAdminStores();
  return NextResponse.json(stores, { status: 200 });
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
      { error: "Format data toko tidak valid." },
      { status: 400 },
    );
  }

  const parsed = createStoreSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Data toko tidak valid.",
        issues: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  const input = parsed.data;
  const existingEmail = await prisma.user.findUnique({
    where: { email: input.ownerEmail },
    select: { id: true },
  });
  if (existingEmail) {
    return NextResponse.json(
      { error: "Email Owner sudah terdaftar." },
      { status: 409 },
    );
  }

  const passwordHash = await hashPassword(input.ownerPassword);

  try {
    const created = await prisma.$transaction(async (tx) => {
      const store = await tx.store.create({
        data: {
          name: input.name,
          address: input.address,
          phone: input.phone,
          isActive: true,
        },
        select: {
          id: true,
          name: true,
          address: true,
          phone: true,
          isActive: true,
          createdAt: true,
        },
      });

      const { ownerRoleId } = await seedStoreDefaultRoles(tx, store.id);

      const ownerUser = await tx.user.create({
        data: {
          name: input.ownerName,
          email: input.ownerEmail,
          passwordHash,
          isSuperAdmin: false,
          isActive: true,
        },
        select: { id: true },
      });

      await tx.storeMembership.create({
        data: {
          storeId: store.id,
          userId: ownerUser.id,
          isActive: true,
        },
      });

      await tx.userStoreRole.create({
        data: {
          storeId: store.id,
          userId: ownerUser.id,
          roleId: ownerRoleId,
        },
      });

      return {
        id: store.id,
        name: store.name,
        address: store.address,
        phone: store.phone,
        isActive: store.isActive,
        memberCount: 1,
        activeOwnerCount: 1,
        roleCount: 2,
        createdAt: store.createdAt.toISOString(),
      };
    });

    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "Email Owner sudah terdaftar." },
        { status: 409 },
      );
    }
    throw error;
  }
}

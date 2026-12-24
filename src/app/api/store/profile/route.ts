import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { requireApiSession } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import { getStoreProfile } from "@/lib/settings/queries";
import { updateStoreProfileSchema } from "@/lib/settings/schemas";

export async function GET() {
  const session = await requireApiSession();
  if (!session) {
    return NextResponse.json(
      { error: "Sesi tidak valid. Silakan masuk kembali." },
      { status: 401 },
    );
  }

  const profile = await getStoreProfile(session.storeId);
  return NextResponse.json(profile, { status: 200 });
}

export async function PATCH(request: NextRequest) {
  const session = await requireApiSession();
  if (!session) {
    return NextResponse.json(
      { error: "Sesi tidak valid. Silakan masuk kembali." },
      { status: 401 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Format data profil toko tidak valid." },
      { status: 400 },
    );
  }

  const parsed = updateStoreProfileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ?? "Data profil toko tidak valid.",
        issues: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  const updated = await prisma.store.update({
    where: { id: session.storeId },
    data: {
      name: parsed.data.name,
      address: parsed.data.address,
      phone: parsed.data.phone,
    },
    select: {
      id: true,
      name: true,
      address: true,
      phone: true,
    },
  });

  // Update NavRail initials, /kasir header, settings sidebar footer, and receipt headers
  revalidatePath("/", "layout");

  return NextResponse.json(updated, { status: 200 });
}

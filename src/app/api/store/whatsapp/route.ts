import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import { getStoreWhatsappSettings } from "@/lib/settings/queries";
import { updateStoreWhatsappSchema } from "@/lib/settings/schemas";

export async function GET() {
  const guard = await requireApiPermission("settings:store");
  if (guard.errorResponse) {
    return guard.errorResponse;
  }
  const { session } = guard;

  const settings = await getStoreWhatsappSettings(session.storeId);
  return NextResponse.json(settings, { status: 200 });
}

export async function PATCH(request: NextRequest) {
  const guard = await requireApiPermission("settings:store");
  if (guard.errorResponse) {
    return guard.errorResponse;
  }
  const { session } = guard;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Format data pengaturan WhatsApp tidak valid." },
      { status: 400 },
    );
  }

  const parsed = updateStoreWhatsappSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ??
          "Data pengaturan WhatsApp tidak valid.",
        issues: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  const updated = await prisma.store.update({
    where: { id: session.storeId },
    data: {
      whatsappChannel: parsed.data.whatsappChannel,
      whatsappTemplate: parsed.data.whatsappTemplate,
    },
    select: {
      id: true,
      name: true,
      address: true,
      phone: true,
      whatsappChannel: true,
      whatsappTemplate: true,
    },
  });

  // Ensure /kasir, /kasir/pembayaran, /pesanan, and /pengaturan pick up updated WA settings
  revalidatePath("/", "layout");

  return NextResponse.json(updated, { status: 200 });
}

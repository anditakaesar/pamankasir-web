import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { requireApiSession } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import { updateStorePrintModeSchema } from "@/lib/settings/schemas";

export async function GET() {
  const session = await requireApiSession();
  if (!session) {
    return NextResponse.json(
      { error: "Sesi tidak valid. Silakan masuk kembali." },
      { status: 401 },
    );
  }

  const store = await prisma.store.findUnique({
    where: { id: session.storeId },
    select: { id: true, printMode: true },
  });

  return NextResponse.json(
    store ?? { id: session.storeId, printMode: "BROWSER_58MM" },
    { status: 200 },
  );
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
      { error: "Format data mode printer tidak valid." },
      { status: 400 },
    );
  }

  const parsed = updateStorePrintModeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Mode printer tidak valid.",
        issues: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  const updated = await prisma.store.update({
    where: { id: session.storeId },
    data: {
      printMode: parsed.data.printMode,
    },
    select: {
      id: true,
      printMode: true,
    },
  });

  revalidatePath("/", "layout");

  return NextResponse.json(updated, { status: 200 });
}

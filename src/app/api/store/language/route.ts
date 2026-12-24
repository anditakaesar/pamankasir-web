import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { requireApiSession } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import { LANGUAGE_COOKIE_NAME } from "@/lib/i18n/types";
import { updateStoreLanguageSchema } from "@/lib/settings/schemas";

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
      { error: "Format data bahasa tidak valid." },
      { status: 400 },
    );
  }

  const parsed = updateStoreLanguageSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Pilihan bahasa tidak valid.",
        issues: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  const updated = await prisma.store.update({
    where: { id: session.storeId },
    data: {
      language: parsed.data.language,
    },
    select: {
      id: true,
      language: true,
    },
  });

  revalidatePath("/", "layout");

  const response = NextResponse.json(updated, { status: 200 });
  response.cookies.set(LANGUAGE_COOKIE_NAME, updated.language, {
    path: "/",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 365,
  });

  return response;
}

import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import { updateStoreThemeSchema } from "@/lib/settings/schemas";
import { THEME_COOKIE_NAME } from "@/lib/theme/themes";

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
      { error: "Format data tema tidak valid." },
      { status: 400 },
    );
  }

  const parsed = updateStoreThemeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Pilihan tema tidak valid.",
        issues: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  const updated = await prisma.store.update({
    where: { id: session.storeId },
    data: {
      theme: parsed.data.theme,
    },
    select: {
      id: true,
      theme: true,
    },
  });

  revalidatePath("/", "layout");

  const response = NextResponse.json(updated, { status: 200 });
  response.cookies.set(THEME_COOKIE_NAME, updated.theme, {
    path: "/",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 365,
  });

  return response;
}

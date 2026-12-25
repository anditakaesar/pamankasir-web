import { NextResponse, type NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth-guard";
import {
  getStorageProvider,
  MAX_MENU_IMAGE_BYTES,
  StorageValidationError,
} from "@/lib/storage";

export async function POST(request: NextRequest) {
  const guard = await requireApiPermission("menu:manage");
  if (guard.errorResponse) {
    return guard.errorResponse;
  }
  const { session } = guard;

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Format unggahan tidak valid." },
      { status: 400 },
    );
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "Pilih file gambar terlebih dahulu." },
      { status: 400 },
    );
  }

  if (file.size > MAX_MENU_IMAGE_BYTES) {
    return NextResponse.json(
      { error: "Ukuran gambar melebihi batas maksimal 5MB." },
      { status: 413 },
    );
  }

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const storage = getStorageProvider();
    const saved = await storage.saveMenuImage({
      storeId: session.storeId,
      buffer,
      mimeType: file.type,
    });

    return NextResponse.json(saved, { status: 201 });
  } catch (error) {
    if (error instanceof StorageValidationError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }
    throw error;
  }
}

import { NextResponse, type NextRequest } from "next/server";
import { requireApiSession } from "@/lib/auth-guard";
import {
  getStorageProvider,
  isValidUploadFilename,
  isValidUploadStoreId,
} from "@/lib/storage";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ storeId: string; filename: string }> },
) {
  const session = await requireApiSession();
  if (!session) {
    return NextResponse.json(
      { error: "Sesi tidak valid. Silakan masuk kembali." },
      { status: 401 },
    );
  }

  const { storeId, filename } = await context.params;

  if (!isValidUploadStoreId(storeId) || !isValidUploadFilename(filename)) {
    return NextResponse.json(
      { error: "Path gambar tidak valid." },
      { status: 400 },
    );
  }

  if (storeId !== session.storeId) {
    return NextResponse.json(
      { error: "Akses gambar ditolak." },
      { status: 403 },
    );
  }

  const storage = getStorageProvider();
  const stored = await storage.read(`${storeId}/${filename}`);
  if (!stored) {
    return NextResponse.json(
      { error: "Gambar tidak ditemukan." },
      { status: 404 },
    );
  }

  return new NextResponse(new Uint8Array(stored.buffer), {
    status: 200,
    headers: {
      "Content-Type": stored.contentType,
      "Cache-Control": "private, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

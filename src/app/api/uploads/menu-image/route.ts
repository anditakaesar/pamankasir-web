import { NextResponse, type NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth-guard";
import { createWindowLimiter } from "@/lib/security/rate-limit";
import {
  getStorageProvider,
  MAX_MENU_IMAGE_BYTES,
  MAX_MENU_IMAGE_MULTIPART_BYTES,
  StorageValidationError,
} from "@/lib/storage";

const UPLOAD_WINDOW_MS = 10 * 60 * 1000;
const UPLOAD_MAX_PER_STORE = 30;

const globalForUploadLimit = globalThis as typeof globalThis & {
  __pamanKasirUploadLimiter?: ReturnType<typeof createWindowLimiter>;
};

const uploadLimiter = (globalForUploadLimit.__pamanKasirUploadLimiter ??=
  createWindowLimiter({
    maxRequests: UPLOAD_MAX_PER_STORE,
    windowMs: UPLOAD_WINDOW_MS,
  }));

async function readBoundedBody(
  request: NextRequest,
  maxBytes: number,
): Promise<Uint8Array | null> {
  if (!request.body) {
    return new Uint8Array(0);
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;

      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const combined = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return combined;
}

export async function POST(request: NextRequest) {
  const guard = await requireApiPermission("menu:manage");
  if (guard.errorResponse) {
    return guard.errorResponse;
  }
  const { session } = guard;

  const limitCheck = uploadLimiter.consume(session.storeId);
  if (!limitCheck.allowed) {
    return NextResponse.json(
      {
        error: "Terlalu banyak unggahan gambar. Silakan coba lagi sebentar.",
      },
      {
        status: 429,
        headers: { "Retry-After": String(limitCheck.retryAfterSec) },
      },
    );
  }

  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const contentLength = Number.parseInt(contentLengthHeader, 10);
    if (
      Number.isFinite(contentLength) &&
      contentLength > MAX_MENU_IMAGE_MULTIPART_BYTES
    ) {
      return NextResponse.json(
        { error: "Ukuran unggahan melebihi batas maksimal 5MB." },
        { status: 413 },
      );
    }
  }

  const boundedBytes = await readBoundedBody(
    request,
    MAX_MENU_IMAGE_MULTIPART_BYTES,
  );
  if (boundedBytes === null) {
    return NextResponse.json(
      { error: "Ukuran unggahan melebihi batas maksimal 5MB." },
      { status: 413 },
    );
  }

  let formData: FormData;
  try {
    const boundedRequest = new Response(new Uint8Array(boundedBytes).buffer, {
      headers: request.headers,
    });
    formData = await boundedRequest.formData();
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

import { randomUUID } from "node:crypto";
import {
  mkdir,
  readdir,
  readFile,
  stat,
  unlink,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import sharp, { type Metadata } from "sharp";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  escapeRegex,
  isValidUploadFilename,
  isValidUploadStoreId,
  MAX_IMAGE_INPUT_DIMENSION,
  MAX_IMAGE_INPUT_PIXELS,
  MAX_MENU_IMAGE_BYTES,
  MENU_IMAGE_DIMENSION,
  resolveMaxStoreUploadBytes,
  StorageValidationError,
  type SaveMenuImageInput,
  type SaveMenuImageResult,
  type StorageProvider,
  type StoredFileObject,
} from "./types";

const SHARP_DECODE_OPTIONS = {
  limitInputPixels: MAX_IMAGE_INPUT_PIXELS,
  failOn: "error" as const,
  animated: false,
  pages: 1,
  sequentialRead: true,
};

const ALLOWED_SHARP_FORMATS = new Set(["jpeg", "png", "webp"]);
const ALLOWED_MIME_SET = new Set<string>(ALLOWED_IMAGE_MIME_TYPES);

export function resolveUploadBaseDir(customBaseDir?: string): string {
  const configured =
    customBaseDir ??
    process.env.UPLOAD_DIR ??
    path.join(process.cwd(), "uploads");
  return path.resolve(/*turbopackIgnore: true*/ configured);
}

export class LocalDiskStorageProvider implements StorageProvider {
  private readonly baseDir: string;
  private readonly maxStoreBytes: number;

  constructor(baseDir?: string, maxStoreBytes?: number) {
    this.baseDir = resolveUploadBaseDir(baseDir);
    this.maxStoreBytes = maxStoreBytes ?? resolveMaxStoreUploadBytes();
  }

  private async getStoreDirectoryBytes(storeDir: string): Promise<number> {
    let entries: string[];
    try {
      entries = await readdir(storeDir);
    } catch (error) {
      if ((error as NodeJS.ErrnoException)?.code === "ENOENT") {
        return 0;
      }
      throw error;
    }

    let total = 0;
    for (const entry of entries) {
      try {
        const info = await stat(path.join(storeDir, entry));
        if (info.isFile()) {
          total += info.size;
        }
      } catch (error) {
        if ((error as NodeJS.ErrnoException)?.code !== "ENOENT") {
          throw error;
        }
      }
    }
    return total;
  }

  private resolveSafePath(storeId: string, filename: string): string | null {
    if (!isValidUploadStoreId(storeId) || !isValidUploadFilename(filename)) {
      return null;
    }

    const candidate = path.resolve(this.baseDir, storeId, filename);
    const prefix = `${this.baseDir}${path.sep}`;
    if (!candidate.startsWith(prefix)) {
      return null;
    }

    return candidate;
  }

  private parseKey(key: string): { storeId: string; filename: string } | null {
    const parts = key.split("/");
    if (parts.length !== 2) return null;
    const [storeId, filename] = parts;
    if (!isValidUploadStoreId(storeId) || !isValidUploadFilename(filename)) {
      return null;
    }
    return { storeId, filename };
  }

  keyFromUrl(storeId: string, url: string | null | undefined): string | null {
    if (!url || !isValidUploadStoreId(storeId)) return null;
    const regex = new RegExp(
      `^/api/uploads/${escapeRegex(storeId)}/([a-f0-9-]+\\.webp)$`,
    );
    const match = url.match(regex);
    if (!match) return null;
    return `${storeId}/${match[1]}`;
  }

  async saveMenuImage(input: SaveMenuImageInput): Promise<SaveMenuImageResult> {
    if (!isValidUploadStoreId(input.storeId)) {
      throw new StorageValidationError("ID toko tidak valid.", 400);
    }

    if (!ALLOWED_MIME_SET.has(input.mimeType.toLowerCase())) {
      throw new StorageValidationError(
        "Format gambar harus JPG, PNG, atau WebP.",
        415,
      );
    }

    if (input.buffer.byteLength === 0) {
      throw new StorageValidationError("File gambar kosong.", 400);
    }

    if (input.buffer.byteLength > MAX_MENU_IMAGE_BYTES) {
      throw new StorageValidationError(
        "Ukuran gambar melebihi batas maksimal 5MB.",
        413,
      );
    }

    let metadata: Metadata;
    try {
      metadata = await sharp(input.buffer, SHARP_DECODE_OPTIONS).metadata();
    } catch {
      throw new StorageValidationError(
        "File tidak dapat dibaca sebagai gambar yang valid.",
        415,
      );
    }

    if (!metadata.format || !ALLOWED_SHARP_FORMATS.has(metadata.format)) {
      throw new StorageValidationError(
        "Format isi file gambar harus JPG, PNG, atau WebP.",
        415,
      );
    }

    if (metadata.pages !== undefined && metadata.pages > 1) {
      throw new StorageValidationError(
        "Gambar animasi tidak didukung. Gunakan gambar statis JPG, PNG, atau WebP.",
        415,
      );
    }

    if (
      !metadata.width ||
      !metadata.height ||
      metadata.width <= 0 ||
      metadata.height <= 0
    ) {
      throw new StorageValidationError("Dimensi gambar tidak valid.", 415);
    }

    if (
      metadata.width > MAX_IMAGE_INPUT_DIMENSION ||
      metadata.height > MAX_IMAGE_INPUT_DIMENSION ||
      metadata.width * metadata.height > MAX_IMAGE_INPUT_PIXELS
    ) {
      throw new StorageValidationError(
        "Resolusi gambar terlalu besar (maksimal 25 MP / 10.000px per sisi).",
        413,
      );
    }

    let webpBuffer: Buffer;
    try {
      // sharp strips EXIF/metadata by default when keepMetadata() is not called.
      webpBuffer = await sharp(input.buffer, SHARP_DECODE_OPTIONS)
        .rotate()
        .resize(MENU_IMAGE_DIMENSION, MENU_IMAGE_DIMENSION, { fit: "cover" })
        .webp({ quality: 82 })
        .toBuffer();
    } catch {
      throw new StorageValidationError(
        "Gagal memproses gambar produk. Silakan coba file lain.",
        400,
      );
    }

    const filename = `${randomUUID().toLowerCase()}.webp`;
    const filePath = this.resolveSafePath(input.storeId, filename);
    if (!filePath) {
      throw new StorageValidationError("Lokasi penyimpanan tidak valid.", 400);
    }

    const storeDir = path.dirname(filePath);
    const usedBytes = await this.getStoreDirectoryBytes(storeDir);
    if (usedBytes + webpBuffer.byteLength > this.maxStoreBytes) {
      throw new StorageValidationError(
        "Kuota penyimpanan gambar toko telah penuh. Hapus gambar yang tidak digunakan terlebih dahulu.",
        413,
      );
    }

    await mkdir(storeDir, { recursive: true });
    await writeFile(filePath, webpBuffer);

    const key = `${input.storeId}/${filename}`;
    return {
      key,
      url: `/api/uploads/${input.storeId}/${filename}`,
    };
  }

  async read(key: string): Promise<StoredFileObject | null> {
    const parsed = this.parseKey(key);
    if (!parsed) return null;

    const filePath = this.resolveSafePath(parsed.storeId, parsed.filename);
    if (!filePath) return null;

    try {
      const buffer = await readFile(filePath);
      return {
        buffer,
        contentType: "image/webp",
      };
    } catch (error) {
      if ((error as NodeJS.ErrnoException)?.code === "ENOENT") {
        return null;
      }
      throw error;
    }
  }

  async delete(key: string): Promise<void> {
    const parsed = this.parseKey(key);
    if (!parsed) return;

    const filePath = this.resolveSafePath(parsed.storeId, parsed.filename);
    if (!filePath) return;

    try {
      await unlink(filePath);
    } catch (error) {
      if ((error as NodeJS.ErrnoException)?.code !== "ENOENT") {
        console.warn("Failed to delete uploaded file:", key, error);
      }
    }
  }
}

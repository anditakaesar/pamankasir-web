export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export type AllowedImageMimeType = (typeof ALLOWED_IMAGE_MIME_TYPES)[number];

export const MAX_MENU_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_MENU_IMAGE_MULTIPART_BYTES = MAX_MENU_IMAGE_BYTES + 256 * 1024; // 5.25 MB including multipart overhead

export const MAX_IMAGE_INPUT_PIXELS = 25_000_000; // 25 MP decompression cap
export const MAX_IMAGE_INPUT_DIMENSION = 10_000; // 10,000 px max width/height

export const DEFAULT_MAX_STORE_UPLOAD_BYTES = 200 * 1024 * 1024; // 200 MB per store

export function resolveMaxStoreUploadBytes(): number {
  const raw = process.env.MAX_STORE_UPLOAD_BYTES;
  if (!raw) return DEFAULT_MAX_STORE_UPLOAD_BYTES;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return DEFAULT_MAX_STORE_UPLOAD_BYTES;
  }
  return parsed;
}

export const MENU_IMAGE_DIMENSION = 512;

export class StorageValidationError extends Error {
  readonly status: 400 | 413 | 415;

  constructor(message: string, status: 400 | 413 | 415 = 400) {
    super(message);
    this.name = "StorageValidationError";
    this.status = status;
  }
}

export interface SaveMenuImageInput {
  storeId: string;
  buffer: Buffer;
  mimeType: string;
}

export interface SaveMenuImageResult {
  key: string;
  url: string;
}

export interface StoredFileObject {
  buffer: Buffer;
  contentType: string;
}

export const STORE_ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
export const FILENAME_PATTERN = /^[a-f0-9-]+\.webp$/;

export function isValidUploadStoreId(storeId: string): boolean {
  return STORE_ID_PATTERN.test(storeId);
}

export function isValidUploadFilename(filename: string): boolean {
  return FILENAME_PATTERN.test(filename);
}

export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export interface StorageProvider {
  saveMenuImage(input: SaveMenuImageInput): Promise<SaveMenuImageResult>;
  read(key: string): Promise<StoredFileObject | null>;
  delete(key: string): Promise<void>;
  keyFromUrl(storeId: string, url: string | null | undefined): string | null;
}

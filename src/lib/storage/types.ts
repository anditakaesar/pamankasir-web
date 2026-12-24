export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export type AllowedImageMimeType = (typeof ALLOWED_IMAGE_MIME_TYPES)[number];

export const MAX_MENU_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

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

import { LocalDiskStorageProvider } from "./local-disk";
import type { StorageProvider } from "./types";

let singleton: StorageProvider | null = null;

export function getStorageProvider(): StorageProvider {
  if (!singleton) {
    // Swappable to S3 / Cloudflare R2 via env var post-MVP
    singleton = new LocalDiskStorageProvider();
  }
  return singleton;
}

export * from "./types";

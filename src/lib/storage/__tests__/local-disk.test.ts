import { afterEach, describe, expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { LocalDiskStorageProvider } from "../local-disk";
import { StorageValidationError } from "../types";

const tempDirs: string[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await mkdtemp(
    path.join(os.tmpdir(), "paman-kasir-storage-test-"),
  );
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) {
      await rm(dir, { recursive: true, force: true });
    }
  }
});

describe("LocalDiskStorageProvider hardening", () => {
  test("saves valid static PNG image as WebP", async () => {
    const dir = await makeTempDir();
    const provider = new LocalDiskStorageProvider(dir, 10 * 1024 * 1024);

    const png = await sharp({
      create: {
        width: 120,
        height: 120,
        channels: 3,
        background: { r: 20, g: 120, b: 100 },
      },
    })
      .png()
      .toBuffer();

    const saved = await provider.saveMenuImage({
      storeId: "store-alpha",
      buffer: png,
      mimeType: "image/png",
    });

    expect(saved.url).toMatch(
      /^\/api\/uploads\/store-alpha\/[a-f0-9-]+\.webp$/,
    );
    const readBack = await provider.read(saved.key);
    expect(readBack?.contentType).toBe("image/webp");
  });

  test("rejects image exceeding per-store disk quota with 413", async () => {
    const dir = await makeTempDir();
    // Quota of 10 bytes guarantees the encoded WebP exceeds quota
    const provider = new LocalDiskStorageProvider(dir, 10);

    const png = await sharp({
      create: {
        width: 64,
        height: 64,
        channels: 3,
        background: { r: 200, g: 50, b: 50 },
      },
    })
      .png()
      .toBuffer();

    let caught: unknown;
    try {
      await provider.saveMenuImage({
        storeId: "store-quota",
        buffer: png,
        mimeType: "image/png",
      });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(StorageValidationError);
    expect((caught as StorageValidationError).status).toBe(413);
  });

  test("rejects images exceeding MAX_IMAGE_INPUT_DIMENSION", async () => {
    const dir = await makeTempDir();
    const provider = new LocalDiskStorageProvider(dir, 10 * 1024 * 1024);

    const tallPng = await sharp({
      create: {
        width: 1,
        height: 10_001,
        channels: 3,
        background: { r: 255, g: 255, b: 255 },
      },
    })
      .png()
      .toBuffer();

    let caught: unknown;
    try {
      await provider.saveMenuImage({
        storeId: "store-dim",
        buffer: tallPng,
        mimeType: "image/png",
      });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(StorageValidationError);
    expect((caught as StorageValidationError).status).toBe(413);
  });

  test("rejects non-image payload claiming image/png", async () => {
    const dir = await makeTempDir();
    const provider = new LocalDiskStorageProvider(dir, 10 * 1024 * 1024);

    let caught: unknown;
    try {
      await provider.saveMenuImage({
        storeId: "store-bad",
        buffer: Buffer.from("not an image"),
        mimeType: "image/png",
      });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(StorageValidationError);
    expect((caught as StorageValidationError).status).toBe(415);
  });
});

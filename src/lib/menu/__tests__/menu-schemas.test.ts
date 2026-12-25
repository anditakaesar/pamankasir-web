import { describe, expect, test } from "bun:test";
import { mkdtemp, rm, stat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import {
  computeNormalizedCategoryOrder,
  createMenuItemSchema,
  formatIntegerInput,
  getVariantRuleSummaryBadge,
  isValidStoreImageUrl,
  normalizeSelectionBounds,
  reorderMenuItemsSchema,
  updateMenuItemSchema,
  upsertVariantGroupSchema,
} from "@/lib/menu/schemas";
import { LocalDiskStorageProvider } from "@/lib/storage/local-disk";
import {
  MAX_MENU_IMAGE_BYTES,
  MENU_IMAGE_DIMENSION,
  StorageValidationError,
} from "@/lib/storage/types";

describe("isValidStoreImageUrl", () => {
  test("accepts matching store UUID webp URL", () => {
    expect(
      isValidStoreImageUrl(
        "store_123",
        "/api/uploads/store_123/550e8400-e29b-41d4-a716-446655440000.webp",
      ),
    ).toBe(true);
  });

  test("rejects cross-store, traversal, external, or non-webp URLs", () => {
    expect(
      isValidStoreImageUrl(
        "store_123",
        "/api/uploads/other_store/550e8400-e29b-41d4-a716-446655440000.webp",
      ),
    ).toBe(false);
    expect(
      isValidStoreImageUrl(
        "store_123",
        "/api/uploads/store_123/../secret.webp",
      ),
    ).toBe(false);
    expect(
      isValidStoreImageUrl(
        "store_123",
        "https://evil.example/api/uploads/store_123/550e8400-e29b-41d4-a716-446655440000.webp",
      ),
    ).toBe(false);
    expect(
      isValidStoreImageUrl(
        "store_123",
        "/api/uploads/store_123/550e8400-e29b-41d4-a716-446655440000.png",
      ),
    ).toBe(false);
  });
});

describe("computeNormalizedCategoryOrder", () => {
  test("moves item up and clamps out-of-range positions to 1..N", () => {
    expect(computeNormalizedCategoryOrder(["a", "b", "c"], "c", 1)).toEqual([
      "c",
      "a",
      "b",
    ]);
    expect(computeNormalizedCategoryOrder(["a", "b", "c"], "a", 99)).toEqual([
      "b",
      "c",
      "a",
    ]);
    expect(computeNormalizedCategoryOrder(["a", "b", "c"], "b", 0)).toEqual([
      "b",
      "a",
      "c",
    ]);
  });

  test("inserts a new ID at desired 1-based position", () => {
    expect(computeNormalizedCategoryOrder(["a", "b", "c"], "d", 2)).toEqual([
      "a",
      "d",
      "b",
      "c",
    ]);
  });
});

describe("reorderMenuItemsSchema", () => {
  test("accepts valid categoryId and unique orderedIds", () => {
    const parsed = reorderMenuItemsSchema.safeParse({
      categoryId: "cat-1",
      orderedIds: ["item-2", "item-1", "item-3"],
    });
    expect(parsed.success).toBe(true);
  });

  test("rejects missing categoryId, empty orderedIds, and duplicate IDs", () => {
    expect(
      reorderMenuItemsSchema.safeParse({
        categoryId: "  ",
        orderedIds: ["item-1"],
      }).success,
    ).toBe(false);

    expect(
      reorderMenuItemsSchema.safeParse({
        categoryId: "cat-1",
        orderedIds: [],
      }).success,
    ).toBe(false);

    expect(
      reorderMenuItemsSchema.safeParse({
        categoryId: "cat-1",
        orderedIds: ["item-1", "item-2", "item-1"],
      }).success,
    ).toBe(false);
  });
});

describe("variant group rules & schema", () => {
  test("normalizes canonical bounds per rule", () => {
    expect(
      normalizeSelectionBounds({ selectionRule: "OPTIONAL_SINGLE" }),
    ).toEqual({ minSelect: 0, maxSelect: 1 });
    expect(
      normalizeSelectionBounds({ selectionRule: "REQUIRED_SINGLE" }),
    ).toEqual({ minSelect: 1, maxSelect: 1 });
    expect(normalizeSelectionBounds({ selectionRule: "MULTIPLE" })).toEqual({
      minSelect: 0,
      maxSelect: null,
    });
    expect(
      normalizeSelectionBounds({
        selectionRule: "CUSTOM",
        minSelect: 2,
        maxSelect: 4,
      }),
    ).toEqual({ minSelect: 2, maxSelect: 4 });
  });

  test("rejects invalid CUSTOM bounds, empty options, and negative priceDelta", () => {
    const badMax = upsertVariantGroupSchema.safeParse({
      name: "Topping",
      selectionRule: "CUSTOM",
      minSelect: 3,
      maxSelect: 2,
      options: [{ name: "Boba", priceDeltaIdr: 5000 }],
    });
    expect(badMax.success).toBe(false);

    const noOptions = upsertVariantGroupSchema.safeParse({
      name: "Topping",
      selectionRule: "MULTIPLE",
      options: [],
    });
    expect(noOptions.success).toBe(false);

    const negativeDelta = upsertVariantGroupSchema.safeParse({
      name: "Topping",
      selectionRule: "MULTIPLE",
      options: [{ name: "Boba", priceDeltaIdr: -1000 }],
    });
    expect(negativeDelta.success).toBe(false);
  });

  test("rejects CUSTOM minSelect exceeding options length and caps formatIntegerInput digits", () => {
    const badMin = upsertVariantGroupSchema.safeParse({
      name: "Topping",
      selectionRule: "CUSTOM",
      minSelect: 3,
      maxSelect: null,
      options: [
        { name: "Boba", priceDeltaIdr: 5000 },
        { name: "Jelly", priceDeltaIdr: 4000 },
      ],
    });
    expect(badMin.success).toBe(false);

    expect(formatIntegerInput("9".repeat(30))).toBe(999_999_999_999);
    expect(Number.isSafeInteger(formatIntegerInput("9".repeat(30)))).toBe(true);
  });

  test("rejects duplicate option IDs and oversized imageUrl", () => {
    const dupOpt = upsertVariantGroupSchema.safeParse({
      name: "Size",
      selectionRule: "REQUIRED_SINGLE",
      options: [
        { id: "opt-1", name: "Regular", priceDeltaIdr: 0 },
        { id: "opt-1", name: "Large", priceDeltaIdr: 5000 },
      ],
    });
    expect(dupOpt.success).toBe(false);

    const longUrl = createMenuItemSchema.safeParse({
      name: "Latte",
      priceIdr: 25000,
      categoryId: "cat-1",
      imageUrl: `/api/uploads/store/${"a".repeat(520)}.webp`,
    });
    expect(longUrl.success).toBe(false);
  });

  test("validates pricingMode and weightUnit on menu item schemas", () => {
    const defaultUnit = createMenuItemSchema.safeParse({
      name: "Kopi Susu",
      priceIdr: 22000,
      categoryId: "cat-1",
    });
    expect(defaultUnit.success).toBe(true);
    if (defaultUnit.success) {
      expect(defaultUnit.data.pricingMode).toBe("UNIT");
      expect(defaultUnit.data.weightUnit).toBeNull();
    }

    const weightDefaultKg = createMenuItemSchema.safeParse({
      name: "Apel Fuji",
      priceIdr: 45000,
      categoryId: "cat-1",
      pricingMode: "WEIGHT",
    });
    expect(weightDefaultKg.success).toBe(true);
    if (weightDefaultKg.success) {
      expect(weightDefaultKg.data.pricingMode).toBe("WEIGHT");
      expect(weightDefaultKg.data.weightUnit).toBe("KG");
    }

    const weightOns = createMenuItemSchema.safeParse({
      name: "Kacang Mete",
      priceIdr: 18000,
      categoryId: "cat-1",
      pricingMode: "WEIGHT",
      weightUnit: "ONS_100G",
    });
    expect(weightOns.success).toBe(true);
    if (weightOns.success) {
      expect(weightOns.data.weightUnit).toBe("ONS_100G");
    }

    const invalidUpdateUnitWithWeight = updateMenuItemSchema.safeParse({
      pricingMode: "UNIT",
      weightUnit: "KG",
    });
    expect(invalidUpdateUnitWithWeight.success).toBe(false);

    const invalidUpdateWeightNullUnit = updateMenuItemSchema.safeParse({
      pricingMode: "WEIGHT",
      weightUnit: null,
    });
    expect(invalidUpdateWeightNullUnit.success).toBe(false);
  });

  test("accepts CUSTOM with null maxSelect (unlimited)", () => {
    const ok = upsertVariantGroupSchema.safeParse({
      name: "Extra",
      selectionRule: "CUSTOM",
      minSelect: 1,
      maxSelect: null,
      options: [{ name: "Shot Espresso", priceDeltaIdr: 6000 }],
    });
    expect(ok.success).toBe(true);
  });

  test("formats variant summary badges consistently", () => {
    expect(
      getVariantRuleSummaryBadge({
        selectionRule: "REQUIRED_SINGLE",
        minSelect: 1,
        maxSelect: 1,
        menuItemCount: 10,
      }),
    ).toBe("Wajib • 1 • 10 menu");
    expect(
      getVariantRuleSummaryBadge({
        selectionRule: "OPTIONAL_SINGLE",
        minSelect: 0,
        maxSelect: 1,
        menuItemCount: 6,
      }),
    ).toBe("Opsional • 0–1 • 6 menu");
    expect(
      getVariantRuleSummaryBadge({
        selectionRule: "MULTIPLE",
        minSelect: 0,
        maxSelect: null,
        menuItemCount: 4,
      }),
    ).toBe("Banyak • 0+ • 4 menu");
    expect(
      getVariantRuleSummaryBadge({
        selectionRule: "CUSTOM",
        minSelect: 1,
        maxSelect: 3,
        menuItemCount: 2,
      }),
    ).toBe("Kustom • 1–3 • 2 menu");
  });
});

describe("LocalDiskStorageProvider", () => {
  test("resizes valid PNG to 512x512 WebP, reads back, and deletes cleanly", async () => {
    const tempDir = await mkdtemp(
      path.join(os.tmpdir(), "paman-kasir-upload-"),
    );
    try {
      const storage = new LocalDiskStorageProvider(tempDir);
      const sourcePng = await sharp({
        create: {
          width: 800,
          height: 600,
          channels: 3,
          background: { r: 0, g: 106, b: 96 },
        },
      })
        .png()
        .toBuffer();

      const saved = await storage.saveMenuImage({
        storeId: "seed-store-test",
        buffer: sourcePng,
        mimeType: "image/png",
      });

      expect(saved.url).toMatch(
        /^\/api\/uploads\/seed-store-test\/[a-f0-9-]+\.webp$/,
      );
      expect(storage.keyFromUrl("seed-store-test", saved.url)).toBe(saved.key);
      expect(storage.keyFromUrl("other-store", saved.url)).toBeNull();

      const readBack = await storage.read(saved.key);
      expect(readBack).not.toBeNull();
      expect(readBack?.contentType).toBe("image/webp");

      const meta = await sharp(readBack!.buffer).metadata();
      expect(meta.format).toBe("webp");
      expect(meta.width).toBe(MENU_IMAGE_DIMENSION);
      expect(meta.height).toBe(MENU_IMAGE_DIMENSION);

      await storage.delete(saved.key);
      expect(await storage.read(saved.key)).toBeNull();

      // Deleting again is idempotent
      await expect(storage.delete(saved.key)).resolves.toBeUndefined();

      const diskPath = path.join(tempDir, saved.key);
      await expect(stat(diskPath)).rejects.toThrow();
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  test("rejects disallowed MIME, spoofed content, oversized buffer, and path traversal", async () => {
    const tempDir = await mkdtemp(
      path.join(os.tmpdir(), "paman-kasir-upload-"),
    );
    try {
      const storage = new LocalDiskStorageProvider(tempDir);

      await expect(
        storage.saveMenuImage({
          storeId: "store-1",
          buffer: Buffer.from("<svg></svg>"),
          mimeType: "image/svg+xml",
        }),
      ).rejects.toBeInstanceOf(StorageValidationError);

      await expect(
        storage.saveMenuImage({
          storeId: "store-1",
          buffer: Buffer.from("not actually a jpeg"),
          mimeType: "image/jpeg",
        }),
      ).rejects.toBeInstanceOf(StorageValidationError);

      await expect(
        storage.saveMenuImage({
          storeId: "store-1",
          buffer: Buffer.alloc(MAX_MENU_IMAGE_BYTES + 1),
          mimeType: "image/png",
        }),
      ).rejects.toBeInstanceOf(StorageValidationError);

      expect(await storage.read("store-1/../../etc/passwd")).toBeNull();
      expect(await storage.read("../store-1/abc.webp")).toBeNull();
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });
});

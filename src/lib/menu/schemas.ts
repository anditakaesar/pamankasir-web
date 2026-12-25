import { z } from "zod";
import {
  CATEGORY_ICON_KEYS,
  CATEGORY_TONE_KEYS,
} from "@/lib/pos/category-tone";
import type { PosSelectionRule } from "@/lib/pos/types";
import { escapeRegex } from "@/lib/storage/types";

export const MAX_PRICE_IDR = 100_000_000;

export function isValidStoreImageUrl(storeId: string, url: string): boolean {
  if (!storeId || !/^[a-zA-Z0-9_-]+$/.test(storeId)) return false;
  const regex = new RegExp(
    `^/api/uploads/${escapeRegex(storeId)}/[a-f0-9-]+\\.webp$`,
  );
  return regex.test(url);
}

export function dedupeIds(ids: string[]): string[] {
  return [...new Set(ids)];
}

export const pricingModeSchema = z.enum(["UNIT", "WEIGHT"]);

export const weightUnitSchema = z.enum(["KG", "ONS_100G", "GRAM"]);

export const createMenuItemSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Nama menu wajib diisi.")
      .max(100, "Nama menu maksimal 100 karakter."),
    description: z
      .string()
      .trim()
      .max(300, "Deskripsi maksimal 300 karakter.")
      .optional()
      .default(""),
    priceIdr: z
      .number()
      .int("Harga harus berupa bilangan bulat.")
      .min(0, "Harga tidak boleh negatif.")
      .max(MAX_PRICE_IDR, "Harga terlalu besar."),
    pricingMode: pricingModeSchema.optional().default("UNIT"),
    weightUnit: weightUnitSchema.nullable().optional(),
    categoryId: z.string().trim().min(1, "Kategori wajib dipilih."),
    variantGroupIds: z
      .array(z.string().trim().min(1))
      .max(50, "Maksimal 50 grup varian per menu.")
      .optional()
      .default([]),
    imageUrl: z.string().trim().max(512).nullable().optional(),
    isActive: z.boolean().optional().default(true),
  })
  .transform((data) => ({
    ...data,
    weightUnit:
      data.pricingMode === "WEIGHT" ? (data.weightUnit ?? "KG") : null,
  }));

export type CreateMenuItemInput = z.infer<typeof createMenuItemSchema>;

export const updateMenuItemSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Nama menu wajib diisi.")
      .max(100, "Nama menu maksimal 100 karakter.")
      .optional(),
    description: z
      .string()
      .trim()
      .max(300, "Deskripsi maksimal 300 karakter.")
      .optional(),
    priceIdr: z
      .number()
      .int("Harga harus berupa bilangan bulat.")
      .min(0, "Harga tidak boleh negatif.")
      .max(MAX_PRICE_IDR, "Harga terlalu besar.")
      .optional(),
    pricingMode: pricingModeSchema.optional(),
    weightUnit: weightUnitSchema.nullable().optional(),
    categoryId: z.string().trim().min(1, "Kategori wajib dipilih.").optional(),
    variantGroupIds: z
      .array(z.string().trim().min(1))
      .max(50, "Maksimal 50 grup varian per menu.")
      .optional(),
    imageUrl: z.string().trim().max(512).nullable().optional(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Tidak ada perubahan yang dikirim.",
  })
  .superRefine((data, ctx) => {
    if (data.pricingMode === "UNIT" && data.weightUnit) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["weightUnit"],
        message: "Satuan berat tidak berlaku untuk menu per satuan.",
      });
    }
    if (data.pricingMode === "WEIGHT" && data.weightUnit === null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["weightUnit"],
        message: "Satuan berat wajib dipilih untuk menu timbangan.",
      });
    }
  });

export type UpdateMenuItemInput = z.infer<typeof updateMenuItemSchema>;

export const reorderMenuItemsSchema = z.object({
  categoryId: z.string().trim().min(1, "Kategori wajib dipilih."),
  orderedIds: z
    .array(z.string().trim().min(1))
    .min(1, "Daftar urutan menu tidak boleh kosong.")
    .max(500, "Maksimal 500 menu dalam satu pengurutan.")
    .refine((ids) => new Set(ids).size === ids.length, {
      message: "Urutan menu mengandung ID duplikat.",
    }),
});

export type ReorderMenuItemsInput = z.infer<typeof reorderMenuItemsSchema>;

export const createCategorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Nama kategori wajib diisi.")
    .max(80, "Nama kategori maksimal 80 karakter."),
  iconKey: z.enum(CATEGORY_ICON_KEYS).optional().default("utensils"),
  colorTone: z.enum(CATEGORY_TONE_KEYS).optional().default("neutral"),
  sortOrder: z
    .number()
    .int("Urutan tampil harus bilangan bulat.")
    .min(1, "Urutan tampil minimal 1.")
    .max(999, "Urutan tampil maksimal 999.")
    .optional(),
});

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;

export const updateCategorySchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Nama kategori wajib diisi.")
      .max(80, "Nama kategori maksimal 80 karakter.")
      .optional(),
    iconKey: z.enum(CATEGORY_ICON_KEYS).optional(),
    colorTone: z.enum(CATEGORY_TONE_KEYS).optional(),
    sortOrder: z
      .number()
      .int("Urutan tampil harus bilangan bulat.")
      .min(1, "Urutan tampil minimal 1.")
      .max(999, "Urutan tampil maksimal 999.")
      .optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Tidak ada perubahan yang dikirim.",
  });

export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;

export const reorderCategoriesSchema = z.object({
  orderedIds: z
    .array(z.string().trim().min(1))
    .min(1, "Daftar urutan kategori tidak boleh kosong.")
    .max(200)
    .refine((ids) => new Set(ids).size === ids.length, {
      message: "Urutan kategori mengandung ID duplikat.",
    }),
});

export type ReorderCategoriesInput = z.infer<typeof reorderCategoriesSchema>;

/**
 * Pure helper to move/insert an ID at a 1-based position and return
 * a sequentially normalized list of IDs (1..N).
 */
export function computeNormalizedCategoryOrder(
  existingIds: string[],
  movingId: string,
  targetPosition: number,
): string[] {
  const withoutMoving = existingIds.filter((id) => id !== movingId);
  const maxPos = withoutMoving.length + 1;
  const clampedPos = Math.max(1, Math.min(maxPos, Math.trunc(targetPosition)));
  const insertIdx = clampedPos - 1;
  const next = [...withoutMoving];
  next.splice(insertIdx, 0, movingId);
  return next;
}

export const selectionRuleSchema = z.enum([
  "OPTIONAL_SINGLE",
  "REQUIRED_SINGLE",
  "MULTIPLE",
  "CUSTOM",
]);

export function normalizeSelectionBounds(input: {
  selectionRule: PosSelectionRule;
  minSelect?: number;
  maxSelect?: number | null;
}): { minSelect: number; maxSelect: number | null } {
  switch (input.selectionRule) {
    case "OPTIONAL_SINGLE":
      return { minSelect: 0, maxSelect: 1 };
    case "REQUIRED_SINGLE":
      return { minSelect: 1, maxSelect: 1 };
    case "MULTIPLE":
      return { minSelect: 0, maxSelect: null };
    case "CUSTOM": {
      const minSelect = Math.max(0, Math.trunc(input.minSelect ?? 0));
      const rawMax = input.maxSelect;
      const maxSelect =
        rawMax === undefined || rawMax === null ? null : Math.trunc(rawMax);
      return { minSelect, maxSelect };
    }
  }
}

export const variantOptionInputSchema = z.object({
  id: z.string().trim().min(1).optional(),
  name: z
    .string()
    .trim()
    .min(1, "Nama opsi wajib diisi.")
    .max(80, "Nama opsi maksimal 80 karakter."),
  priceDeltaIdr: z
    .number()
    .int("Tambahan harga harus bilangan bulat.")
    .min(0, "Tambahan harga tidak boleh negatif.")
    .max(MAX_PRICE_IDR, "Tambahan harga terlalu besar."),
});

export const upsertVariantGroupSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Nama grup varian wajib diisi.")
      .max(80, "Nama grup varian maksimal 80 karakter."),
    selectionRule: selectionRuleSchema,
    minSelect: z.number().int().min(0).max(99).optional().default(0),
    maxSelect: z.number().int().min(1).max(99).nullable().optional(),
    options: z
      .array(variantOptionInputSchema)
      .min(1, "Minimal 1 opsi varian wajib ditambahkan.")
      .max(100, "Maksimal 100 opsi per grup varian."),
  })
  .superRefine((data, ctx) => {
    const seenOptionIds = new Set<string>();
    for (const [index, opt] of data.options.entries()) {
      if (opt.id) {
        if (seenOptionIds.has(opt.id)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["options", index, "id"],
            message: "Opsi varian mengandung ID duplikat.",
          });
        }
        seenOptionIds.add(opt.id);
      }
    }

    if (data.selectionRule === "CUSTOM") {
      const min = data.minSelect ?? 0;
      const max = data.maxSelect ?? null;
      if (min > data.options.length) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["minSelect"],
          message: "Min Pilih tidak boleh melebihi jumlah opsi.",
        });
      }
      if (max !== null && max < min) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["maxSelect"],
          message: "Maks Pilih tidak boleh lebih kecil dari Min Pilih.",
        });
      }
    }
  });

export type UpsertVariantGroupInput = z.infer<typeof upsertVariantGroupSchema>;

export function getVariantRuleSummaryBadge(group: {
  selectionRule: PosSelectionRule;
  minSelect: number;
  maxSelect: number | null;
  menuItemCount: number;
}): string {
  let ruleText: string;
  switch (group.selectionRule) {
    case "REQUIRED_SINGLE":
      ruleText = "Wajib • 1";
      break;
    case "OPTIONAL_SINGLE":
      ruleText = "Opsional • 0–1";
      break;
    case "MULTIPLE":
      ruleText = "Banyak • 0+";
      break;
    case "CUSTOM": {
      const min = Math.max(0, group.minSelect);
      const max = group.maxSelect;
      if (max !== null) {
        ruleText = min === max ? `Wajib • ${min}` : `Kustom • ${min}–${max}`;
      } else if (min > 0) {
        ruleText = `Wajib • ${min}+`;
      } else {
        ruleText = "Banyak • 0+";
      }
      break;
    }
  }
  return `${ruleText} • ${group.menuItemCount} menu`;
}

export function formatIntegerInput(value: string, maxDigits = 12): number {
  const digits = value.replace(/[^\d]/g, "").slice(0, maxDigits);
  if (!digits) return 0;
  return Number.parseInt(digits, 10);
}

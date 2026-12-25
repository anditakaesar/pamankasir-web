import { z } from "zod";
import { formatIdr } from "@/lib/format";
import type { AppLanguage, PosChargePricingType } from "@/lib/pos/types";
import type { AdditionalChargeAdminDto } from "./types";

export const MAX_CHARGE_FIXED_IDR = 100_000_000;
export const MAX_WHATSAPP_TEMPLATE_LEN = 1000;

export const whatsappChannelSchema = z.enum(["WA_WEB", "CLIPBOARD"]);

export const appLanguageSchema = z.enum(["ID", "EN"]);

export const appThemeSchema = z.enum([
  "TEAL",
  "ESPRESSO",
  "MATCHA",
  "TERRACOTTA",
  "MIDNIGHT",
  "OBSIDIAN",
]);

export const printModeSchema = z.enum([
  "BROWSER_58MM",
  "WEB_BLUETOOTH",
  "WEB_USB",
]);

export const updateStoreThemeSchema = z.object({
  theme: appThemeSchema,
});

export type UpdateStoreThemeInput = z.infer<typeof updateStoreThemeSchema>;

export const updateStorePrintModeSchema = z.object({
  printMode: printModeSchema,
});

export type UpdateStorePrintModeInput = z.infer<
  typeof updateStorePrintModeSchema
>;

export const updateStoreLanguageSchema = z.object({
  language: appLanguageSchema,
});

export type UpdateStoreLanguageInput = z.infer<
  typeof updateStoreLanguageSchema
>;

export const updateStoreWhatsappSchema = z.object({
  whatsappChannel: whatsappChannelSchema,
  whatsappTemplate: z
    .string()
    .trim()
    .max(MAX_WHATSAPP_TEMPLATE_LEN, "Template pesan maksimal 1.000 karakter."),
});

export type UpdateStoreWhatsappInput = z.infer<
  typeof updateStoreWhatsappSchema
>;

export const updateStoreProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Nama toko minimal 2 karakter.")
    .max(100, "Nama toko maksimal 100 karakter."),
  address: z
    .string()
    .trim()
    .min(5, "Alamat toko minimal 5 karakter.")
    .max(300, "Alamat toko maksimal 300 karakter."),
  phone: z
    .string()
    .trim()
    .min(6, "Nomor telepon minimal 6 karakter.")
    .max(30, "Nomor telepon maksimal 30 karakter."),
});

export type UpdateStoreProfileInput = z.infer<typeof updateStoreProfileSchema>;

export const chargePricingTypeSchema = z.enum(["PERCENTAGE", "FIXED", "OPEN"]);

export function normalizeChargeRules(input: {
  pricingType: PosChargePricingType;
  value: number;
  autoApply: boolean;
}): { value: number; autoApply: boolean } {
  if (input.pricingType === "OPEN") {
    return { value: 0, autoApply: false };
  }
  return {
    value: Math.max(0, Math.trunc(input.value)),
    autoApply: input.autoApply,
  };
}

export const upsertChargeSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Nama biaya wajib diisi.")
      .max(80, "Nama biaya maksimal 80 karakter."),
    pricingType: chargePricingTypeSchema,
    value: z
      .number()
      .int("Nilai biaya harus berupa bilangan bulat.")
      .min(0, "Nilai biaya tidak boleh negatif."),
    autoApply: z.boolean().optional().default(false),
    isActive: z.boolean().optional().default(true),
  })
  .superRefine((data, ctx) => {
    if (data.pricingType === "PERCENTAGE" && data.value > 100) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["value"],
        message: "Persentase maksimal 100%.",
      });
    }
    if (data.pricingType === "FIXED" && data.value > MAX_CHARGE_FIXED_IDR) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["value"],
        message: "Nominal tetap terlalu besar.",
      });
    }
  });

export type UpsertChargeInput = z.infer<typeof upsertChargeSchema>;

export const patchChargeSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Nama biaya wajib diisi.")
      .max(80, "Nama biaya maksimal 80 karakter.")
      .optional(),
    pricingType: chargePricingTypeSchema.optional(),
    value: z
      .number()
      .int("Nilai biaya harus berupa bilangan bulat.")
      .min(0, "Nilai biaya tidak boleh negatif.")
      .optional(),
    autoApply: z.boolean().optional(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Tidak ada perubahan yang dikirim.",
  });

export type PatchChargeInput = z.infer<typeof patchChargeSchema>;

export function getChargeTypeLabel(
  pricingType: PosChargePricingType,
  language: AppLanguage = "ID",
): string {
  const isEn = language === "EN";
  switch (pricingType) {
    case "PERCENTAGE":
      return isEn ? "Percentage" : "Persentase";
    case "FIXED":
      return isEn ? "Fixed Amount" : "Nominal Tetap";
    case "OPEN":
      return isEn ? "Open Amount" : "Nominal Bebas";
  }
}

export function formatChargeAdminSubtitle(
  charge: Pick<AdditionalChargeAdminDto, "pricingType" | "value" | "autoApply">,
  language: AppLanguage = "ID",
): string {
  const isEn = language === "EN";
  const applyLabel = charge.autoApply
    ? isEn
      ? "Auto"
      : "Otomatis"
    : isEn
      ? "Optional"
      : "Opsional";
  switch (charge.pricingType) {
    case "PERCENTAGE":
      return isEn
        ? `Percentage • ${charge.value}% of subtotal after discount • ${applyLabel}`
        : `Persentase • ${charge.value}% dari subtotal setelah diskon • ${applyLabel}`;
    case "FIXED":
      return isEn
        ? `Fixed Amount • ${formatIdr(charge.value)} • ${applyLabel}`
        : `Nominal Tetap • ${formatIdr(charge.value)} • ${applyLabel}`;
    case "OPEN":
      return isEn
        ? "Open Amount • Entered per order • Optional"
        : "Nominal Bebas • Diisi per pesanan • Opsional";
  }
}

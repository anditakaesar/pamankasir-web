import { z } from "zod";
import { MAX_INT4 } from "@/lib/pos/pricing";
import { MAX_WEIGHT_GRAMS, MIN_WEIGHT_GRAMS } from "@/lib/pos/weight";

export const MAX_OPEN_CHARGE_ENTRIES = 50;

export const orderLineInputSchema = z.object({
  menuItemId: z.string().min(1),
  selectedOptionIds: z.array(z.string().min(1)).max(50),
  itemNote: z.string().trim().max(240).optional().default(""),
  qty: z.number().int().min(1).max(999),
  weightGrams: z
    .number()
    .int()
    .min(MIN_WEIGHT_GRAMS)
    .max(MAX_WEIGHT_GRAMS)
    .nullable()
    .optional(),
});

export type OrderLineInput = z.infer<typeof orderLineInputSchema>;

const openChargeAmountsSchema = z
  .record(z.string(), z.number().int().min(0).max(MAX_INT4))
  .refine((obj) => Object.keys(obj).length <= MAX_OPEN_CHARGE_ENTRIES, {
    message: "Terlalu banyak biaya bebas dalam satu pesanan.",
  });

export const createOrderSchema = z
  .object({
    idempotencyKey: z.string().uuid(),
    status: z.enum(["PAID", "OPEN"]).optional().default("PAID"),
    orderType: z.enum(["DINE_IN", "TAKEAWAY"]),
    customerName: z.string().trim().max(120).optional().default(""),
    note: z.string().trim().max(500).optional().default(""),
    discountIdr: z.number().int().min(0).max(MAX_INT4),
    paymentMethod: z.enum(["CASH", "QRIS", "CARD"]).nullable().optional(),
    cashReceivedIdr: z.number().int().min(0).max(MAX_INT4).nullable().optional(),
    expectedGrandTotalIdr: z.number().int().min(0).max(MAX_INT4),
    items: z.array(orderLineInputSchema).min(1).max(200),
    appliedChargeIds: z.array(z.string().min(1)).max(50),
    openChargeAmounts: openChargeAmountsSchema,
  })
  .superRefine((data, ctx) => {
    if (data.status === "PAID" && !data.paymentMethod) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["paymentMethod"],
        message: "Metode pembayaran wajib dipilih untuk pesanan lunas.",
      });
    }
    if (data.status === "OPEN" && data.customerName.trim().length < 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["customerName"],
        message:
          "Nama pelanggan atau nomor meja wajib diisi untuk tagihan terbuka.",
      });
    }
  });

export type CreateOrderInput = z.infer<typeof createOrderSchema>;

export const updateOpenOrderSchema = z.object({
  orderType: z.enum(["DINE_IN", "TAKEAWAY"]),
  customerName: z
    .string()
    .trim()
    .min(1, "Nama pelanggan atau nomor meja wajib diisi.")
    .max(120),
  note: z.string().trim().max(500).optional().default(""),
  discountIdr: z.number().int().min(0).max(MAX_INT4),
  expectedGrandTotalIdr: z.number().int().min(0).max(MAX_INT4),
  items: z.array(orderLineInputSchema).min(1).max(200),
  appliedChargeIds: z.array(z.string().min(1)).max(50),
  openChargeAmounts: openChargeAmountsSchema,
});

export type UpdateOpenOrderInput = z.infer<typeof updateOpenOrderSchema>;

export const payOpenOrderSchema = z
  .object({
    paymentMethod: z.enum(["CASH", "QRIS", "CARD"]),
    cashReceivedIdr: z.number().int().min(0).max(MAX_INT4).nullable().optional(),
    expectedGrandTotalIdr: z.number().int().min(0).max(MAX_INT4),
    // Optional full cart payload when settling after editing in /kasir
    orderType: z.enum(["DINE_IN", "TAKEAWAY"]).optional(),
    customerName: z.string().trim().max(120).optional(),
    note: z.string().trim().max(500).optional(),
    discountIdr: z.number().int().min(0).max(MAX_INT4).optional(),
    items: z.array(orderLineInputSchema).min(1).max(200).optional(),
    appliedChargeIds: z.array(z.string().min(1)).max(50).optional(),
    openChargeAmounts: openChargeAmountsSchema.optional(),
  })
  .superRefine((data, ctx) => {
    if (data.items && !data.orderType) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["orderType"],
        message: "Tipe pesanan wajib diisi saat memperbarui daftar item.",
      });
    }
  });

export type PayOpenOrderInput = z.infer<typeof payOpenOrderSchema>;

export const voidOrderSchema = z.object({
  reason: z.string().trim().max(300).optional().default(""),
});

export type VoidOrderInput = z.infer<typeof voidOrderSchema>;

export const listOrdersQuerySchema = z.object({
  datePreset: z
    .enum(["today", "yesterday", "last7days"])
    .optional()
    .default("today"),
  status: z.enum(["ALL", "OPEN", "PAID", "VOID"]).optional().default("ALL"),
  search: z.string().trim().max(100).optional().default(""),
  orderType: z.enum(["ALL", "DINE_IN", "TAKEAWAY"]).optional().default("ALL"),
  paymentMethod: z
    .enum(["ALL", "CASH", "QRIS", "CARD"])
    .optional()
    .default("ALL"),
  cursor: z.string().min(1).optional(),
  take: z.coerce.number().int().min(1).max(50).optional().default(20),
});

export type ListOrdersQueryInput = z.infer<typeof listOrdersQuerySchema>;

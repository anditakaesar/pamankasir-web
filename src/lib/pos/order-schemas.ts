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

export const createOrderSchema = z.object({
  idempotencyKey: z.string().uuid(),
  orderType: z.enum(["DINE_IN", "TAKEAWAY"]),
  customerName: z.string().trim().max(120).optional().default(""),
  note: z.string().trim().max(500).optional().default(""),
  discountIdr: z.number().int().min(0).max(MAX_INT4),
  paymentMethod: z.enum(["CASH", "QRIS", "CARD"]),
  cashReceivedIdr: z.number().int().min(0).max(MAX_INT4).nullable().optional(),
  expectedGrandTotalIdr: z.number().int().min(0).max(MAX_INT4),
  items: z.array(orderLineInputSchema).min(1).max(200),
  appliedChargeIds: z.array(z.string().min(1)).max(50),
  openChargeAmounts: z
    .record(z.string(), z.number().int().min(0).max(MAX_INT4))
    .refine((obj) => Object.keys(obj).length <= MAX_OPEN_CHARGE_ENTRIES, {
      message: "Terlalu banyak biaya bebas dalam satu pesanan.",
    }),
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;

export const listOrdersQuerySchema = z.object({
  datePreset: z
    .enum(["today", "yesterday", "last7days"])
    .optional()
    .default("today"),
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

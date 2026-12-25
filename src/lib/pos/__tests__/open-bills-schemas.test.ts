import { describe, expect, it } from "bun:test";
import {
  createOrderSchema,
  listOrdersQuerySchema,
  payOpenOrderSchema,
  updateOpenOrderSchema,
  voidOrderSchema,
} from "@/lib/pos/order-schemas";
import { getPaymentMethodLabel } from "@/lib/pos/receipt-formatter";
import {
  DEFAULT_CASHIER_PERMISSIONS,
  DEFAULT_OWNER_PERMISSIONS,
  PERMISSION_CODES,
} from "@/lib/rbac/permissions";

const BASE_LINE = {
  menuItemId: "item_1",
  selectedOptionIds: [],
  itemNote: "",
  qty: 1,
};

const VALID_UUID = "550e8400-e29b-41d4-a716-446655440000";

describe("Open Bills & Void order schemas", () => {
  it("accepts OPEN order with customerName and null paymentMethod", () => {
    const res = createOrderSchema.safeParse({
      idempotencyKey: VALID_UUID,
      status: "OPEN",
      orderType: "DINE_IN",
      customerName: "Meja 4",
      note: "",
      discountIdr: 0,
      paymentMethod: null,
      cashReceivedIdr: null,
      expectedGrandTotalIdr: 25000,
      items: [BASE_LINE],
      appliedChargeIds: [],
      openChargeAmounts: {},
    });
    expect(res.success).toBe(true);
  });

  it("rejects OPEN order when customerName is blank", () => {
    const res = createOrderSchema.safeParse({
      idempotencyKey: VALID_UUID,
      status: "OPEN",
      orderType: "DINE_IN",
      customerName: "   ",
      note: "",
      discountIdr: 0,
      paymentMethod: null,
      expectedGrandTotalIdr: 25000,
      items: [BASE_LINE],
      appliedChargeIds: [],
      openChargeAmounts: {},
    });
    expect(res.success).toBe(false);
  });

  it("requires paymentMethod for PAID orders and defaults status to PAID", () => {
    const missingPay = createOrderSchema.safeParse({
      idempotencyKey: VALID_UUID,
      orderType: "TAKEAWAY",
      customerName: "",
      discountIdr: 0,
      paymentMethod: null,
      expectedGrandTotalIdr: 25000,
      items: [BASE_LINE],
      appliedChargeIds: [],
      openChargeAmounts: {},
    });
    expect(missingPay.success).toBe(false);

    const validPaid = createOrderSchema.safeParse({
      idempotencyKey: VALID_UUID,
      orderType: "TAKEAWAY",
      customerName: "",
      discountIdr: 0,
      paymentMethod: "QRIS",
      expectedGrandTotalIdr: 25000,
      items: [BASE_LINE],
      appliedChargeIds: [],
      openChargeAmounts: {},
    });
    expect(validPaid.success).toBe(true);
    if (validPaid.success) {
      expect(validPaid.data.status).toBe("PAID");
    }
  });

  it("validates updateOpenOrderSchema and payOpenOrderSchema", () => {
    expect(
      updateOpenOrderSchema.safeParse({
        orderType: "DINE_IN",
        customerName: "Meja 4",
        note: "Tambah es teh",
        discountIdr: 0,
        expectedGrandTotalIdr: 40000,
        items: [BASE_LINE],
        appliedChargeIds: [],
        openChargeAmounts: {},
      }).success,
    ).toBe(true);

    expect(
      payOpenOrderSchema.safeParse({
        paymentMethod: "CASH",
        cashReceivedIdr: 50000,
        expectedGrandTotalIdr: 40000,
      }).success,
    ).toBe(true);

    // Passing updated items without orderType is rejected
    expect(
      payOpenOrderSchema.safeParse({
        paymentMethod: "QRIS",
        expectedGrandTotalIdr: 40000,
        items: [BASE_LINE],
      }).success,
    ).toBe(false);
  });

  it("validates voidOrderSchema and listOrdersQuerySchema status filter", () => {
    expect(voidOrderSchema.safeParse({}).success).toBe(true);
    expect(voidOrderSchema.safeParse({ reason: "Salah input" }).success).toBe(
      true,
    );
    expect(
      voidOrderSchema.safeParse({ reason: "a".repeat(301) }).success,
    ).toBe(false);

    const parsed = listOrdersQuerySchema.safeParse({ status: "OPEN" });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.status).toBe("OPEN");
    }
    expect(listOrdersQuerySchema.safeParse({ status: "INVALID" }).success).toBe(
      false,
    );
  });

  it("formats null paymentMethod cleanly as Unpaid / Belum dibayar", () => {
    expect(getPaymentMethodLabel(null, "ID")).toBe("Belum dibayar");
    expect(getPaymentMethodLabel(null, "EN")).toBe("Unpaid");
  });

  it("grants orders:void to OWNER by default and excludes it from CASHIER", () => {
    expect(PERMISSION_CODES).toContain("orders:void");
    expect(DEFAULT_OWNER_PERMISSIONS).toContain("orders:void");
    expect(DEFAULT_CASHIER_PERMISSIONS).not.toContain("orders:void");
  });
});

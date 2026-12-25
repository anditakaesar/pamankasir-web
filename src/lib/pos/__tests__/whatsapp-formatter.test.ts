import { describe, expect, test } from "bun:test";
import {
  buildWhatsappWebUrl,
  formatOrderForWhatsApp,
} from "../whatsapp-formatter";

describe("formatOrderForWhatsApp", () => {
  const sampleTimestamp = "2026-12-06T02:22:00.000Z"; // 2026-12-06 09:22 WIB

  test("matches mobile-app plain-text layout verbatim in English", () => {
    const text = formatOrderForWhatsApp({
      store: {
        name: "Kopi & Co.",
        address: "Jl. Senopati No. 45, Jakarta Selatan",
        phone: "+62 812-3456-7890",
      },
      isSettled: false,
      createdAt: sampleTimestamp,
      customerName: "Andita",
      orderNote: "Frozen",
      items: [
        {
          qty: 2,
          name: "Menu Mix 15",
          variantSummary: "Ops1 • Ops2",
          lineTotalIdr: 76000,
        },
      ],
      subtotalIdr: 76000,
      discountIdr: 3000,
      appliedCharges: [
        {
          name: "Ongkir",
          pricingType: "OPEN",
          rateOrValue: 25000,
          amountIdr: 25000,
        },
      ],
      grandTotalIdr: 98000,
      template: "Transfer via:\nBCA a/n Ujang Useo\n89931038000",
      language: "EN",
    });

    expect(text).toBe(
      [
        "Kopi & Co.\nJl. Senopati No. 45, Jakarta Selatan\n+62 812-3456-7890",
        "Order #DRAFT (UNSETTLED)\n2026-12-06 09:22\nCustomer: Andita\nNote: Frozen",
        "* 2x Menu Mix 15 — Rp 76.000\n  Ops1 • Ops2",
        "Subtotal: Rp 76.000\nDiscount: -Rp 3.000\nOngkir: Rp 25.000\nTotal: Rp 98.000",
        "Transfer via:\nBCA a/n Ujang Useo\n89931038000",
        "Thank you! by PamanKasir",
      ].join("\n\n"),
    );
    expect(text).not.toContain("*Kopi & Co.*");
    expect(text).not.toContain("*Total:");
  });

  test("formats settled Indonesian order with percentage/fixed charges and item notes", () => {
    const text = formatOrderForWhatsApp({
      store: {
        name: "Kopi & Co.",
      },
      isSettled: true,
      orderNumber: "ORD-018",
      createdAt: sampleTimestamp,
      items: [
        {
          qty: 1,
          name: "Caramel Latte",
          variantSummary: "Large, Less Sugar",
          itemNote: "Es sedikit",
          lineTotalIdr: 40000,
        },
        {
          qty: 1,
          name: "Croissant Butter",
          lineTotalIdr: 25000,
        },
      ],
      subtotalIdr: 65000,
      discountIdr: 0,
      appliedCharges: [
        {
          name: "Pajak (PB1)",
          pricingType: "PERCENTAGE",
          rateOrValue: 10,
          amountIdr: 6500,
        },
        {
          name: "Biaya Kemasan",
          pricingType: "FIXED",
          rateOrValue: 2000,
          amountIdr: 2000,
        },
      ],
      grandTotalIdr: 73500,
      paymentMethod: "CASH",
      template: "   ",
    });

    expect(text).toBe(
      [
        "Kopi & Co.",
        "Pesanan #ORD-018 (LUNAS • Tunai)\n2026-12-06 09:22",
        "* 1x Caramel Latte — Rp 40.000\n  Large, Less Sugar • Catatan: Es sedikit\n* 1x Croissant Butter — Rp 25.000",
        "Subtotal: Rp 65.000\nPajak (PB1) (10%): Rp 6.500\nBiaya Kemasan: Rp 2.000\nTotal: Rp 73.500",
        "Terima kasih! by PamanKasir",
      ].join("\n\n"),
    );
  });

  test("formats weight-based items with weight and unit rate", () => {
    const text = formatOrderForWhatsApp({
      store: { name: "Toko Buah Segar" },
      isSettled: true,
      orderNumber: "#ORD-030",
      createdAt: sampleTimestamp,
      items: [
        {
          qty: 1,
          name: "Apel Fuji",
          pricingMode: "WEIGHT",
          weightUnit: "KG",
          weightGrams: 750,
          unitPriceIdr: 45000,
          variantSummary: "Box Kemasan",
          lineTotalIdr: 36750,
        },
      ],
      subtotalIdr: 36750,
      discountIdr: 0,
      appliedCharges: [],
      grandTotalIdr: 36750,
      paymentMethod: "CASH",
    });

    expect(text).toContain(
      "* Apel Fuji (0,75 kg @ Rp 45.000/kg) — Rp 36.750",
    );
    expect(text).toContain("  Box Kemasan");
  });

  test("encodes wa.me URL properly", () => {
    const url = buildWhatsappWebUrl("Kopi & Co.\nTotal: Rp 10.000");
    expect(url).toBe(
      "https://wa.me/?text=Kopi%20%26%20Co.%0ATotal%3A%20Rp%2010.000",
    );
  });
});

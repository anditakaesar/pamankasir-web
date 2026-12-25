import { describe, expect, test } from "bun:test";
import {
  RECEIPT_COLS,
  centerLine,
  formatThermalReceipt,
  sanitizeReceiptText,
  twoColLine,
  wrapLines,
} from "../receipt-formatter";

describe("receipt-formatter helpers", () => {
  test("centerLine pads up to 32 columns and clamps overflow", () => {
    const centered = centerLine("KOPI & CO.");
    expect(centered.length).toBe(RECEIPT_COLS);
    expect(centered.trim()).toBe("KOPI & CO.");
    expect(centerLine("A".repeat(40)).length).toBe(RECEIPT_COLS);
  });

  test("twoColLine aligns left and right within 32 columns", () => {
    const line = twoColLine("TOTAL", "Rp 117.300");
    expect(line.length).toBe(RECEIPT_COLS);
    expect(line.startsWith("TOTAL")).toBe(true);
    expect(line.endsWith("Rp 117.300")).toBe(true);
  });

  test("wrapLines splits long Indonesian text cleanly", () => {
    const wrapped = wrapLines(
      "Jl. Senopati No. 45, Kebayoran Baru, Jakarta Selatan",
      32,
    );
    expect(wrapped.length).toBeGreaterThan(1);
    for (const line of wrapped) {
      expect(line.length).toBeLessThanOrEqual(32);
    }
  });

  test("strips control characters and avoids splitting surrogate pairs", () => {
    expect(sanitizeReceiptText("Kopi\x1b[31m\x1d!\nBaru")).toBe(
      "Kopi [31m ! Baru",
    );

    const emojiLine = centerLine("☕".repeat(40), 10);
    expect(Array.from(emojiLine).length).toBe(10);
    expect(/[\uD800-\uDFFF]/.test(emojiLine)).toBe(false);

    const wrappedEmoji = wrapLines("😀".repeat(12), 5);
    for (const line of wrappedEmoji) {
      expect(Array.from(line).length).toBeLessThanOrEqual(5);
      // Ensure no lone surrogates exist
      for (const ch of Array.from(line)) {
        expect(ch).toBe("😀");
      }
    }
  });
});

describe("formatThermalReceipt", () => {
  const baseInput = {
    store: {
      name: "Kopi & Co.",
      address: "Jl. Senopati No. 45, Jakarta Selatan",
      phone: "+62 812-3456-7890",
    },
    createdAt: new Date("2026-12-23T02:30:00.000Z"), // 23/12/2026 09:30 WIB
    orderType: "DINE_IN" as const,
    customerName: "Andi",
    items: [
      {
        qty: 2,
        name: "Kopi Susu Gula Aren Spesial",
        variantSummary: "Large, Oat Milk, Less Sugar",
        itemNote: "Es sedikit saja jangan terlalu penuh",
        lineTotalIdr: 84000,
      },
      {
        qty: 1,
        name: "Croissant Butter",
        lineTotalIdr: 25000,
      },
    ],
    subtotalIdr: 109000,
    discountIdr: 9000,
    appliedCharges: [
      {
        name: "Pajak (PB1)",
        pricingType: "PERCENTAGE" as const,
        rateOrValue: 10,
        amountIdr: 10000,
      },
      {
        name: "Biaya Layanan",
        pricingType: "PERCENTAGE" as const,
        rateOrValue: 5,
        amountIdr: 5000,
      },
    ],
    grandTotalIdr: 115000,
  };

  test("unsettled receipt shows BELUM LUNAS, DRAFT, and omits cash lines", () => {
    const receipt = formatThermalReceipt({
      ...baseInput,
      isSettled: false,
      paymentMethod: "CASH",
      cashReceivedIdr: 150000,
      changeDueIdr: 35000,
    });

    for (const line of receipt.allLines) {
      expect(line.length).toBeLessThanOrEqual(RECEIPT_COLS);
    }

    expect(receipt.plainText).toContain("KOPI & CO.");
    expect(receipt.plainText).toContain("*** BELUM LUNAS ***");
    expect(receipt.plainText).toContain("DRAFT");
    expect(receipt.plainText).toContain("23/12/2026 09:30");
    expect(receipt.plainText).toContain("Makan di Tempat");
    expect(receipt.plainText).toContain("Andi");
    expect(receipt.plainText).toContain("-Rp 9.000");
    expect(receipt.plainText).toContain("Rp 115.000");
    expect(receipt.plainText).not.toContain("Tunai Diterima");
    expect(receipt.plainText).not.toContain("Kembalian");
    expect(receipt.plainText).toContain("by PamanKasir");
  });

  test("settled CASH receipt shows LUNAS • Tunai, tendered cash, and change", () => {
    const receipt = formatThermalReceipt({
      ...baseInput,
      isSettled: true,
      orderNumber: "#ORD-019",
      paymentMethod: "CASH",
      cashReceivedIdr: 150000,
      changeDueIdr: 35000,
    });

    for (const line of receipt.allLines) {
      expect(line.length).toBeLessThanOrEqual(RECEIPT_COLS);
    }

    expect(receipt.plainText).toContain("LUNAS • Tunai");
    expect(receipt.plainText).toContain("#ORD-019");
    expect(receipt.plainText).toContain("Tunai Diterima");
    expect(receipt.plainText).toContain("Rp 150.000");
    expect(receipt.plainText).toContain("Kembalian");
    expect(receipt.plainText).toContain("Rp 35.000");
  });

  test("settled QRIS receipt omits cash lines and empty optional fields", () => {
    const receipt = formatThermalReceipt({
      store: { name: "Warung Kopi" },
      isSettled: true,
      orderNumber: "#ORD-020",
      createdAt: new Date("2026-12-23T02:30:00.000Z"),
      orderType: "TAKEAWAY",
      items: [{ qty: 1, name: "Teh Tarik", lineTotalIdr: 15000 }],
      subtotalIdr: 15000,
      discountIdr: 0,
      appliedCharges: [],
      grandTotalIdr: 15000,
      paymentMethod: "QRIS",
    });

    for (const line of receipt.allLines) {
      expect(line.length).toBeLessThanOrEqual(RECEIPT_COLS);
    }

    expect(receipt.plainText).toContain("LUNAS • QRIS");
    expect(receipt.plainText).toContain("Bawa Pulang");
    expect(receipt.plainText).not.toContain("Plgn");
    expect(receipt.plainText).not.toContain("Diskon");
    expect(receipt.plainText).not.toContain("Tunai Diterima");
    expect(receipt.plainText).not.toContain("Kembalian");
  });

  test("renders English labels when language is EN", () => {
    const receipt = formatThermalReceipt({
      ...baseInput,
      isSettled: true,
      orderNumber: "#ORD-021",
      paymentMethod: "CASH",
      cashReceivedIdr: 150000,
      changeDueIdr: 35000,
      language: "EN",
    });

    for (const line of receipt.allLines) {
      expect(line.length).toBeLessThanOrEqual(RECEIPT_COLS);
    }

    expect(receipt.plainText).toContain("PAID • Cash");
    expect(receipt.plainText).toContain("Dine In");
    expect(receipt.plainText).toContain("Discount");
    expect(receipt.plainText).toContain("Cash Received");
    expect(receipt.plainText).toContain("Change");
    expect(receipt.plainText).toContain("Thank you for your visit");
  });

  test("renders VOID banner when orderStatus is VOID", () => {
    const receiptId = formatThermalReceipt({
      ...baseInput,
      isSettled: false,
      orderStatus: "VOID",
    });
    expect(receiptId.plainText).toContain("*** DIBATALKAN ***");

    const receiptEn = formatThermalReceipt({
      ...baseInput,
      isSettled: false,
      orderStatus: "VOID",
      language: "EN",
    });
    expect(receiptEn.plainText).toContain("*** VOID ***");
  });

  test("formats weight-based items within 32-column width with rate line", () => {
    const receipt = formatThermalReceipt({
      ...baseInput,
      isSettled: true,
      orderNumber: "#ORD-022",
      paymentMethod: "QRIS",
      items: [
        {
          qty: 1,
          name: "Apel Fuji",
          pricingMode: "WEIGHT",
          weightUnit: "KG",
          weightGrams: 750,
          unitPriceIdr: 45000,
          variantSummary: "Box Kemasan",
          itemNote: "Pilih yang manis",
          lineTotalIdr: 36750,
        },
      ],
      subtotalIdr: 36750,
      discountIdr: 0,
      appliedCharges: [],
      grandTotalIdr: 36750,
    });

    for (const line of receipt.allLines) {
      expect(line.length).toBeLessThanOrEqual(RECEIPT_COLS);
    }
    expect(receipt.plainText).toContain("Apel Fuji");
    expect(receipt.plainText).toContain("Rp 36.750");
    expect(receipt.plainText).toContain("0,75 kg x Rp 45.000/kg");
    expect(receipt.plainText).toContain("Box Kemasan");
    expect(receipt.plainText).not.toContain("1x Apel Fuji");
  });
});

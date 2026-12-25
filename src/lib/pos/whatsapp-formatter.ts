import { formatIdr } from "../format";
import { formatChargeRowLabel } from "./pricing";
import type {
  AppLanguage,
  AppliedChargeLine,
  PosPaymentMethod,
  PosPricingMode,
  PosWeightUnit,
  WhatsappChannel,
} from "./types";
import { formatMenuPrice, formatWeightGrams } from "./weight";
import { formatWibIsoMinutes } from "./wib-date";

export interface WhatsappFormatItem {
  qty: number;
  name: string;
  pricingMode?: PosPricingMode;
  weightUnit?: PosWeightUnit | null;
  weightGrams?: number | null;
  unitPriceIdr?: number;
  variantSummary?: string;
  itemNote?: string;
  lineTotalIdr: number;
}

export interface WhatsappFormatInput {
  store: {
    name: string;
    address?: string;
    phone?: string;
  };
  isSettled: boolean;
  orderNumber?: string;
  createdAt: Date | string;
  customerName?: string;
  orderNote?: string;
  items: WhatsappFormatItem[];
  subtotalIdr: number;
  discountIdr: number;
  appliedCharges: Pick<
    AppliedChargeLine,
    "name" | "pricingType" | "rateOrValue" | "amountIdr"
  >[];
  grandTotalIdr: number;
  paymentMethod?: PosPaymentMethod | null;
  template?: string;
  language?: AppLanguage;
}

export type WhatsappShareResult = "opened" | "copied" | "failed";

function getWhatsappPaymentLabel(
  method: PosPaymentMethod,
  language: AppLanguage,
): string {
  switch (method) {
    case "CASH":
      return language === "EN" ? "Cash" : "Tunai";
    case "QRIS":
      return "QRIS";
    case "CARD":
      return language === "EN" ? "Card" : "Kartu";
  }
}

function normalizeOrderNumber(raw?: string): string {
  const trimmed = raw?.trim() ?? "";
  if (!trimmed) return "#DRAFT";
  return trimmed.startsWith("#") ? trimmed : `#${trimmed}`;
}

/**
 * Formats an order summary as clean plain text matching the mobile app's
 * WhatsApp message layout (no *bold* markdown asterisks so `* ` bullets stay clean).
 */
export function formatOrderForWhatsApp(input: WhatsappFormatInput): string {
  const lang: AppLanguage = input.language ?? "ID";
  const sections: string[] = [];

  // 1. Store header
  const headerLines: string[] = [input.store.name.trim() || "Paman Kasir"];
  if (input.store.address?.trim()) {
    headerLines.push(input.store.address.trim());
  }
  if (input.store.phone?.trim()) {
    headerLines.push(input.store.phone.trim());
  }
  sections.push(headerLines.join("\n"));

  // 2. Order status, timestamp, optional customer & note
  const orderWord = lang === "EN" ? "Order" : "Pesanan";
  const orderNum = input.isSettled
    ? normalizeOrderNumber(input.orderNumber)
    : "#DRAFT";
  const paymentLabel = getWhatsappPaymentLabel(
    input.paymentMethod ?? "CASH",
    lang,
  );
  const statusText = input.isSettled
    ? lang === "EN"
      ? `PAID • ${paymentLabel}`
      : `LUNAS • ${paymentLabel}`
    : lang === "EN"
      ? "UNSETTLED"
      : "BELUM LUNAS";

  const metaLines: string[] = [
    `${orderWord} ${orderNum} (${statusText})`,
    formatWibIsoMinutes(input.createdAt),
  ];
  if (input.customerName?.trim()) {
    metaLines.push(
      `${lang === "EN" ? "Customer" : "Pelanggan"}: ${input.customerName.trim()}`,
    );
  }
  if (input.orderNote?.trim()) {
    metaLines.push(
      `${lang === "EN" ? "Note" : "Catatan"}: ${input.orderNote.trim()}`,
    );
  }
  sections.push(metaLines.join("\n"));

  // 3. Items list
  if (input.items.length > 0) {
    const noteLabel = lang === "EN" ? "Note" : "Catatan";
    const itemLines: string[] = [];

    for (const item of input.items) {
      const isWeight =
        item.pricingMode === "WEIGHT" &&
        typeof item.weightGrams === "number" &&
        item.weightGrams > 0 &&
        item.weightUnit != null;

      if (isWeight && item.weightUnit && typeof item.weightGrams === "number") {
        const weightLabel = formatWeightGrams(
          item.weightGrams,
          item.weightUnit,
          lang,
        );
        const rateSuffix =
          typeof item.unitPriceIdr === "number"
            ? ` @ ${formatMenuPrice(item.unitPriceIdr, "WEIGHT", item.weightUnit)}`
            : "";
        itemLines.push(
          `* ${item.name} (${weightLabel}${rateSuffix}) — ${formatIdr(item.lineTotalIdr)}`,
        );
      } else {
        itemLines.push(
          `* ${item.qty}x ${item.name} — ${formatIdr(item.lineTotalIdr)}`,
        );
      }
      const subParts: string[] = [];
      if (item.variantSummary?.trim()) {
        subParts.push(item.variantSummary.trim());
      }
      if (item.itemNote?.trim()) {
        subParts.push(`${noteLabel}: ${item.itemNote.trim()}`);
      }
      if (subParts.length > 0) {
        itemLines.push(`  ${subParts.join(" • ")}`);
      }
    }

    sections.push(itemLines.join("\n"));
  }

  // 4. Totals
  const totalLines: string[] = [`Subtotal: ${formatIdr(input.subtotalIdr)}`];
  if (input.discountIdr > 0) {
    totalLines.push(
      `${lang === "EN" ? "Discount" : "Diskon"}: -${formatIdr(input.discountIdr)}`,
    );
  }
  for (const charge of input.appliedCharges) {
    const label = formatChargeRowLabel({
      chargeId: "",
      name: charge.name,
      pricingType: charge.pricingType,
      rateOrValue: charge.rateOrValue,
      amountIdr: charge.amountIdr,
    });
    totalLines.push(`${label}: ${formatIdr(charge.amountIdr)}`);
  }
  totalLines.push(`Total: ${formatIdr(input.grandTotalIdr)}`);
  sections.push(totalLines.join("\n"));

  // 5. Optional custom template
  const templateText = input.template?.trim();
  if (templateText) {
    sections.push(templateText);
  }

  // 6. Footer
  sections.push(
    lang === "EN" ? "Thank you! by PamanKasir" : "Terima kasih! by PamanKasir",
  );

  return sections.join("\n\n");
}

export function buildWhatsappWebUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to execCommand fallback (e.g. non-HTTPS LAN origin or denied permission)
    }
  }

  if (typeof document === "undefined") return false;

  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.top = "-9999px";
    textarea.style.left = "-9999px";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export async function shareViaWhatsApp({
  text,
  channel,
}: {
  text: string;
  channel: WhatsappChannel;
}): Promise<WhatsappShareResult> {
  if (typeof window === "undefined") return "failed";

  if (channel === "WA_WEB") {
    const url = buildWhatsappWebUrl(text);
    const opened = window.open(url, "_blank", "noopener,noreferrer");
    if (opened) {
      return "opened";
    }
  }

  const copied = await copyTextToClipboard(text);
  return copied ? "copied" : "failed";
}

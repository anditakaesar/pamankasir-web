"use client";

import {
  ArrowRight,
  Check,
  NotebookPen,
  Plus,
  ShoppingBag,
  Tag,
  Trash2,
  User,
  X,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useCart } from "@/components/pos/cart-provider";
import { TicketItemRow } from "@/components/pos/ticket-item-row";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { cn, formatIdr } from "@/lib/format";
import { formatChargeChipLabel, formatChargeRowLabel } from "@/lib/pos/pricing";
import type { CartLine, PosCharge } from "@/lib/pos/types";

export interface OrderTicketPanelProps {
  onEditLine: (line: CartLine) => void;
  onDecrementLine: (line: CartLine) => void;
  onRequestClearCart: () => void;
  hideHeaderTitle?: boolean;
  layout?: "panel" | "mobile-screen";
  onAddMore?: () => void;
}

function parseDigits(value: string): number {
  const digits = value.replace(/\D/g, "");
  if (!digits) return 0;
  return Number.parseInt(digits, 10) || 0;
}

export function OrderTicketPanel({
  onEditLine,
  onDecrementLine,
  onRequestClearCart,
  hideHeaderTitle = false,
  layout = "panel",
  onAddMore,
}: OrderTicketPanelProps) {
  const {
    state,
    charges,
    breakdown,
    totalQty,
    incrementLine,
    setOrderType,
    setCustomerName,
    setOrderNote,
    setDiscountIdr,
    toggleCharge,
    setOpenChargeAmount,
  } = useCart();

  const [isEditingDiscount, setIsEditingDiscount] = useState(false);
  const [discountInput, setDiscountInput] = useState("");
  const [openChargeEditorId, setOpenChargeEditorId] = useState<string | null>(
    null,
  );
  const [openChargeInput, setOpenChargeInput] = useState("");

  const hasItems = state.items.length > 0;

  const handleOpenDiscount = () => {
    setDiscountInput(state.discountIdr > 0 ? String(state.discountIdr) : "");
    setIsEditingDiscount(true);
  };

  const handleApplyDiscount = () => {
    const parsed = parseDigits(discountInput);
    const clamped =
      breakdown.subtotalIdr > 0
        ? Math.min(parsed, breakdown.subtotalIdr)
        : parsed;
    setDiscountIdr(clamped);
    setIsEditingDiscount(false);
  };

  const handleClearDiscount = () => {
    setDiscountIdr(0);
    setDiscountInput("");
    setIsEditingDiscount(false);
  };

  const handleChargeChipClick = (charge: PosCharge) => {
    const isApplied = state.appliedChargeIds.includes(charge.id);

    if (charge.pricingType === "OPEN") {
      if (isApplied) {
        toggleCharge(charge);
        if (openChargeEditorId === charge.id) {
          setOpenChargeEditorId(null);
          setOpenChargeInput("");
        }
      } else {
        setOpenChargeEditorId(charge.id);
        setOpenChargeInput("");
      }
      return;
    }

    toggleCharge(charge);
  };

  const handleConfirmOpenCharge = (chargeId: string) => {
    const parsed = parseDigits(openChargeInput);
    setOpenChargeAmount(chargeId, parsed);
    setOpenChargeEditorId(null);
    setOpenChargeInput("");
  };

  const orderTypeToggle = (
    <div className="grid grid-cols-2 gap-2">
      <button
        type="button"
        aria-pressed={state.orderType === "DINE_IN"}
        onClick={() => setOrderType("DINE_IN")}
        className={cn(
          "inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
          state.orderType === "DINE_IN"
            ? "border-transparent bg-active-pill text-on-primary-container"
            : "border-border-subtle bg-surface text-ink-secondary hover:border-border-strong hover:text-ink-primary",
        )}
      >
        {state.orderType === "DINE_IN" ? (
          <Check className="size-4 shrink-0" aria-hidden="true" />
        ) : null}
        <span className="truncate">Makan di Tempat</span>
      </button>

      <button
        type="button"
        aria-pressed={state.orderType === "TAKEAWAY"}
        onClick={() => setOrderType("TAKEAWAY")}
        className={cn(
          "inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
          state.orderType === "TAKEAWAY"
            ? "border-transparent bg-active-pill text-on-primary-container"
            : "border-border-subtle bg-surface text-ink-secondary hover:border-border-strong hover:text-ink-primary",
        )}
      >
        {state.orderType === "TAKEAWAY" ? (
          <Check className="size-4 shrink-0" aria-hidden="true" />
        ) : null}
        <span className="truncate">Bawa Pulang</span>
      </button>
    </div>
  );

  const customerNameInput = (
    <label className="flex min-h-11 items-center gap-2 rounded-xl border border-border-subtle bg-surface-subtle px-3 transition-colors focus-within:border-primary focus-within:bg-surface focus-within:ring-2 focus-within:ring-primary/20">
      <User className="size-4 shrink-0 text-ink-muted" aria-hidden="true" />
      <input
        type="text"
        value={state.customerName}
        onChange={(e) => setCustomerName(e.target.value)}
        placeholder="Nama pelanggan (opsional)"
        aria-label="Nama pelanggan"
        className="min-h-11 w-full min-w-0 bg-transparent text-base text-ink-primary placeholder:text-ink-muted focus:outline-none md:text-sm"
      />
    </label>
  );

  const orderNoteInput = (
    <label className="flex min-h-11 items-center gap-2 rounded-xl border border-border-subtle bg-surface-subtle px-3 transition-colors focus-within:border-primary focus-within:bg-surface focus-within:ring-2 focus-within:ring-primary/20">
      <NotebookPen
        className="size-4 shrink-0 text-ink-muted"
        aria-hidden="true"
      />
      <input
        type="text"
        value={state.orderNote}
        onChange={(e) => setOrderNote(e.target.value)}
        placeholder="Catatan pesanan (opsional)"
        aria-label="Catatan pesanan"
        className="min-h-11 w-full min-w-0 bg-transparent text-base text-ink-primary placeholder:text-ink-muted focus:outline-none md:text-sm"
      />
    </label>
  );

  const discountEditor = (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        handleApplyDiscount();
      }}
      className="flex items-center gap-2 rounded-xl border border-primary bg-surface-subtle px-3 py-1"
    >
      <span className="text-sm font-medium text-ink-secondary">Rp</span>
      <input
        type="text"
        inputMode="numeric"
        autoFocus
        value={discountInput}
        onChange={(e) => setDiscountInput(e.target.value.replace(/\D/g, ""))}
        placeholder="0"
        aria-label="Nominal diskon dalam Rupiah"
        className="min-h-10 min-w-0 flex-1 bg-transparent text-base font-semibold text-ink-primary tabular-nums focus:outline-none md:text-sm"
      />
      <button
        type="submit"
        className="inline-flex min-h-9 cursor-pointer items-center rounded-lg bg-primary px-3 text-xs font-semibold text-white hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-primary"
      >
        Simpan
      </button>
      <button
        type="button"
        onClick={handleClearDiscount}
        aria-label="Hapus diskon"
        className="inline-flex size-9 cursor-pointer items-center justify-center rounded-lg text-ink-muted hover:bg-surface-tonal hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-primary"
      >
        <X className="size-4" aria-hidden="true" />
      </button>
    </form>
  );

  const discountButton = (
    <button
      type="button"
      onClick={handleOpenDiscount}
      className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-border-subtle bg-surface-subtle px-3 text-sm transition-colors hover:border-border-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      <span className="inline-flex min-w-0 items-center gap-1.5 font-medium text-ink-secondary">
        <Tag className="size-4 shrink-0 text-ink-muted" aria-hidden="true" />
        <span className="truncate">Diskon (Opsional)</span>
      </span>
      <span
        className={cn(
          "shrink-0 font-semibold tabular-nums",
          breakdown.discountIdr > 0 ? "text-danger" : "text-ink-primary",
        )}
      >
        {breakdown.discountIdr > 0
          ? `-${formatIdr(breakdown.discountIdr)}`
          : "Rp 0"}
      </span>
    </button>
  );

  const chargesSection =
    charges.length > 0 ? (
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap gap-1.5" aria-label="Biaya tambahan">
          {charges.map((charge) => {
            const isApplied = state.appliedChargeIds.includes(charge.id);
            const openAmount = state.openChargeAmounts[charge.id] ?? 0;
            const label = formatChargeChipLabel(charge, isApplied, openAmount);

            return (
              <Chip
                key={charge.id}
                selected={isApplied}
                onClick={() => handleChargeChipClick(charge)}
                className="min-h-11 px-3 text-xs font-semibold"
              >
                {label}
              </Chip>
            );
          })}
        </div>

        {openChargeEditorId ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleConfirmOpenCharge(openChargeEditorId);
            }}
            className="flex items-center gap-2 rounded-xl border border-primary bg-surface-subtle px-3 py-1"
          >
            <span className="text-xs font-medium text-ink-secondary">
              {charges.find((c) => c.id === openChargeEditorId)?.name ??
                "Biaya"}
              :
            </span>
            <span className="text-sm font-medium text-ink-secondary">Rp</span>
            <input
              type="text"
              inputMode="numeric"
              autoFocus
              value={openChargeInput}
              onChange={(e) =>
                setOpenChargeInput(e.target.value.replace(/\D/g, ""))
              }
              placeholder="0"
              aria-label="Nominal biaya bebas dalam Rupiah"
              className="min-h-10 min-w-0 flex-1 bg-transparent text-base font-semibold text-ink-primary tabular-nums focus:outline-none md:text-sm"
            />
            <button
              type="submit"
              className="inline-flex min-h-9 cursor-pointer items-center rounded-lg bg-primary px-3 text-xs font-semibold text-white hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-primary"
            >
              Terapkan
            </button>
            <button
              type="button"
              onClick={() => {
                setOpenChargeEditorId(null);
                setOpenChargeInput("");
              }}
              aria-label="Batal input biaya"
              className="inline-flex size-9 cursor-pointer items-center justify-center rounded-lg text-ink-muted hover:bg-surface-tonal hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-primary"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </form>
        ) : null}
      </div>
    ) : null;

  const totalsCard = (
    <div className="flex flex-col gap-1.5 rounded-xl bg-canvas p-3 text-sm">
      <div className="flex items-center justify-between gap-2 text-ink-secondary">
        <span>Subtotal ({totalQty} item)</span>
        <span className="font-medium text-ink-primary tabular-nums">
          {formatIdr(breakdown.subtotalIdr)}
        </span>
      </div>

      {breakdown.discountIdr > 0 ? (
        <div className="flex items-center justify-between gap-2 text-ink-secondary">
          <span>Diskon</span>
          <span className="font-medium text-danger tabular-nums">
            -{formatIdr(breakdown.discountIdr)}
          </span>
        </div>
      ) : null}

      {breakdown.appliedCharges.map((chg) => (
        <div
          key={chg.chargeId}
          className="flex items-center justify-between gap-2 text-ink-secondary"
        >
          <span>{formatChargeRowLabel(chg)}</span>
          <span className="font-medium text-ink-primary tabular-nums">
            {formatIdr(chg.amountIdr)}
          </span>
        </div>
      ))}

      <div className="my-1 border-t border-border-subtle" />

      <div className="flex items-center justify-between gap-2">
        <span className="font-bold text-ink-primary">Total Tagihan</span>
        <span className="text-base font-bold text-primary tabular-nums">
          {formatIdr(breakdown.grandTotalIdr)}
        </span>
      </div>
    </div>
  );

  if (layout === "mobile-screen") {
    return (
      <div className="flex h-full flex-col bg-surface">
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-4">
          {orderTypeToggle}

          <div className="flex flex-col gap-2.5">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-medium text-ink-secondary">
                Nama Pelanggan
              </span>
              {customerNameInput}
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-xs font-medium text-ink-secondary">
                Diskon (Opsional)
              </span>
              {isEditingDiscount ? discountEditor : discountButton}
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-xs font-medium text-ink-secondary">
                Catatan Pesanan
              </span>
              {orderNoteInput}
            </div>
          </div>

          {charges.length > 0 ? (
            <div className="flex flex-col gap-2">
              <span className="text-xs font-semibold tracking-wide text-ink-secondary uppercase">
                Biaya Tambahan
              </span>
              {chargesSection}
            </div>
          ) : null}

          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold tracking-wide text-ink-secondary uppercase tabular-nums">
                Item Pesanan ({totalQty})
              </span>
              {onAddMore ? (
                <button
                  type="button"
                  onClick={onAddMore}
                  className="-my-2 -mr-2 inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1 rounded-lg px-2.5 text-xs font-semibold text-primary transition-colors hover:bg-primary-container/50 focus-visible:outline-2 focus-visible:outline-primary"
                >
                  <Plus className="size-3.5" aria-hidden="true" />
                  <span>Tambah lagi</span>
                </button>
              ) : null}
            </div>

            {!hasItems ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border-subtle bg-surface-subtle px-4 py-8 text-center">
                <div className="flex size-11 items-center justify-center rounded-full bg-surface-tonal text-ink-muted">
                  <ShoppingBag className="size-5" aria-hidden="true" />
                </div>
                <p className="mt-3 text-sm font-semibold text-ink-primary">
                  Belum ada menu dipilih
                </p>
                <p className="mt-1 text-xs/relaxed text-ink-secondary">
                  Kembali ke katalog untuk menambahkan item ke pesanan ini.
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-2.5">
                {state.items.map((line) => (
                  <TicketItemRow
                    key={line.lineKey}
                    line={line}
                    onEdit={onEditLine}
                    onIncrement={(l) => incrementLine(l.lineKey)}
                    onDecrement={onDecrementLine}
                  />
                ))}
              </div>
            )}
          </div>

          {totalsCard}
        </div>

        <div className="shrink-0 border-t border-border-subtle bg-surface px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          {hasItems ? (
            <Link
              href="/kasir/pembayaran"
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-base font-semibold text-white transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <span className="tabular-nums">
                Bayar • {formatIdr(breakdown.grandTotalIdr)}
              </span>
              <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
            </Link>
          ) : (
            <Button size="lg" disabled className="w-full">
              <span>Bayar • Rp 0</span>
              <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
            </Button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col bg-surface">
      {/* Top Section */}
      <div className="flex shrink-0 flex-col gap-3 border-b border-border-subtle px-4 pt-4 pb-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {!hideHeaderTitle ? (
              <h2 className="text-lg font-bold text-ink-primary">Pesanan</h2>
            ) : null}
            <Badge variant="primary" className="tabular-nums">
              {totalQty} item
            </Badge>
          </div>

          <button
            type="button"
            disabled={!hasItems}
            onClick={onRequestClearCart}
            aria-label="Kosongkan pesanan"
            className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-xl text-danger transition-colors hover:bg-danger-bg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger disabled:pointer-events-none disabled:opacity-40"
          >
            <Trash2 className="size-5" aria-hidden="true" />
          </button>
        </div>

        {/* Order Type Toggle */}
        {orderTypeToggle}

        {/* Compact Customer & Note Inputs */}
        <div className="flex flex-col gap-2">
          {customerNameInput}
          {orderNoteInput}
        </div>
      </div>

      {/* Middle Scrollable Ticket Items */}
      <div className="flex min-h-0 flex-1 flex-col px-4 py-3">
        <div className="mb-2.5 flex shrink-0 items-center justify-between gap-2">
          <span className="text-xs font-semibold tracking-wide text-ink-secondary uppercase tabular-nums">
            Daftar Pesanan ({totalQty})
          </span>
          {hasItems ? (
            <span className="text-xs text-ink-muted">
              Ketuk item untuk ubah varian
            </span>
          ) : null}
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pr-0.5">
          {!hasItems ? (
            <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-border-subtle bg-surface-subtle px-4 py-8 text-center">
              <div className="flex size-11 items-center justify-center rounded-full bg-surface-tonal text-ink-muted">
                <ShoppingBag className="size-5" aria-hidden="true" />
              </div>
              <p className="mt-3 text-sm font-semibold text-ink-primary">
                Belum ada menu dipilih
              </p>
              <p className="mt-1 text-xs/relaxed text-ink-secondary">
                Ketuk produk di sebelah kiri untuk mulai membuat pesanan baru.
              </p>
            </div>
          ) : (
            state.items.map((line) => (
              <TicketItemRow
                key={line.lineKey}
                line={line}
                onEdit={onEditLine}
                onIncrement={(l) => incrementLine(l.lineKey)}
                onDecrement={onDecrementLine}
              />
            ))
          )}
        </div>
      </div>

      {/* Bottom Sticky Footer */}
      <div className="flex shrink-0 flex-col gap-2.5 border-t border-border-subtle bg-surface px-4 pt-3 pb-4">
        {/* Compact Discount Editor */}
        {isEditingDiscount ? discountEditor : discountButton}

        {/* Additional Charge Toggle Chips */}
        {chargesSection}

        {/* Totals Summary Card */}
        {totalsCard}

        {/* Checkout CTA */}
        {hasItems ? (
          <Link
            href="/kasir/pembayaran"
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-base font-semibold text-white transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <span className="tabular-nums">
              Lanjut Bayar • {formatIdr(breakdown.grandTotalIdr)}
            </span>
            <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
          </Link>
        ) : (
          <Button size="lg" disabled className="w-full">
            <span>Lanjut Bayar • Rp 0</span>
            <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
          </Button>
        )}
      </div>
    </div>
  );
}

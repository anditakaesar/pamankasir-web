"use client";

import { ArrowRight, ShoppingBag, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { useCart } from "@/components/pos/cart-provider";
import { CatalogEmptyState } from "@/components/pos/catalog-empty-state";
import { CatalogHeader } from "@/components/pos/catalog-header";
import { CatalogToolbar } from "@/components/pos/catalog-toolbar";
import { MobileCartSheet } from "@/components/pos/mobile-cart-sheet";
import { OrderTicketPanel } from "@/components/pos/order-ticket-panel";
import { ProductCard } from "@/components/pos/product-card";
import { VariantPickerModal } from "@/components/pos/variant-picker-modal";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { SlideOverDrawer } from "@/components/ui/slide-over-drawer";
import { useToast } from "@/components/ui/toast";
import { cn, formatIdr } from "@/lib/format";
import { useIsMobile } from "@/lib/hooks/use-media-query";
import type {
  CartLine,
  PosMenuItem,
  PosRegisterData,
  SelectedVariantOption,
} from "@/lib/pos/types";

interface PickerTarget {
  mode: "add" | "edit";
  item: PosMenuItem;
  line?: CartLine;
  instanceKey: string;
}

export interface PosRegisterWorkspaceProps {
  data: PosRegisterData;
}

export function PosRegisterWorkspace({ data }: PosRegisterWorkspaceProps) {
  const {
    state,
    breakdown,
    totalQty,
    qtyByMenuItemId,
    addOrIncrementSimpleItem,
    upsertConfiguredLine,
    decrementLine,
    decrementLatestByMenuItem,
    clearCart,
  } = useCart();
  const { showToast } = useToast();
  const isMobile = useIsMobile();

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategoryId, setSelectedCategoryId] = useState("ALL");
  const [pickerTarget, setPickerTarget] = useState<PickerTarget | null>(null);
  const [clearModalOpen, setClearModalOpen] = useState(false);
  const [cartSheetOpen, setCartSheetOpen] = useState(false);
  const [mobileTicketOpen, setMobileTicketOpen] = useState(false);

  const cartSummaryText = useMemo(
    () => state.items.map((line) => `${line.qty}× ${line.name}`).join(", "),
    [state.items],
  );

  const menuItemMap = useMemo(
    () => new Map(data.menuItems.map((item) => [item.id, item])),
    [data.menuItems],
  );

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return data.menuItems.filter((item) => {
      if (
        selectedCategoryId !== "ALL" &&
        item.categoryId !== selectedCategoryId
      ) {
        return false;
      }
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.categoryName.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
      );
    });
  }, [data.menuItems, searchQuery, selectedCategoryId]);

  const openAddModal = (item: PosMenuItem) => {
    setPickerTarget({
      mode: "add",
      item,
      instanceKey: `add-${item.id}-${Date.now()}`,
    });
  };

  const handleProductSelectOrIncrement = (item: PosMenuItem) => {
    if (item.variantGroups.length > 0) {
      openAddModal(item);
      return;
    }
    addOrIncrementSimpleItem(item);
  };

  const handleProductDecrement = (item: PosMenuItem) => {
    const latestLine = [...state.items]
      .reverse()
      .find((line) => line.menuItemId === item.id);
    if (!latestLine) return;

    decrementLatestByMenuItem(item.id);
    if (latestLine.qty === 1) {
      showToast(`${latestLine.name} dihapus dari pesanan.`, "info");
    }
  };

  const handleEditTicketLine = (line: CartLine) => {
    const liveItem = menuItemMap.get(line.menuItemId);
    const fallbackItem: PosMenuItem = liveItem ?? {
      id: line.menuItemId,
      categoryId: "",
      categoryName: line.categoryName,
      categoryIconKey: line.categoryIconKey,
      categoryColorTone: line.categoryColorTone,
      name: line.name,
      description: "",
      priceIdr: line.basePriceIdr,
      imageUrl: line.imageUrl,
      isActive: true,
      variantGroups: [],
    };

    setPickerTarget({
      mode: "edit",
      item: fallbackItem,
      line,
      instanceKey: `edit-${line.lineKey}-${Date.now()}`,
    });
  };

  const handleDecrementTicketLine = (line: CartLine) => {
    decrementLine(line.lineKey);
    if (line.qty === 1) {
      showToast(`${line.name} dihapus dari pesanan.`, "info");
      if (state.items.length === 1) {
        setCartSheetOpen(false);
      }
    }
  };

  const handleConfirmPicker = (payload: {
    existingLineKey?: string;
    item: PosMenuItem;
    selectedOptions: SelectedVariantOption[];
    itemNote: string;
    qty: number;
  }) => {
    upsertConfiguredLine(payload);
    setPickerTarget(null);
  };

  const handleConfirmClearCart = () => {
    clearCart();
    setClearModalOpen(false);
    setCartSheetOpen(false);
    setMobileTicketOpen(false);
    showToast("Pesanan dikosongkan.", "info");
  };

  const handleProceedToDetail = () => {
    setCartSheetOpen(false);
    setMobileTicketOpen(true);
  };

  return (
    <div className="flex h-full min-h-0 bg-canvas">
      {/* Center Catalog Pane */}
      <section className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="flex shrink-0 flex-col gap-3 px-4 pt-4 pb-3 md:gap-4 md:px-5 md:pt-5">
          <CatalogHeader storeName={data.store.name} totalQty={totalQty} />
          <CatalogToolbar
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            categories={data.categories}
            selectedCategoryId={selectedCategoryId}
            onSelectCategory={setSelectedCategoryId}
            filteredCount={filteredItems.length}
          />
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 pt-1 pb-4 md:px-5 md:pb-6">
          {data.menuItems.length === 0 ? (
            <CatalogEmptyState mode="empty-catalog" />
          ) : filteredItems.length === 0 ? (
            <CatalogEmptyState
              mode="no-results"
              onResetFilters={() => {
                setSearchQuery("");
                setSelectedCategoryId("ALL");
              }}
            />
          ) : (
            <div className="grid grid-cols-2 gap-3 md:gap-3.5 lg:grid-cols-3">
              {filteredItems.map((item) => (
                <ProductCard
                  key={item.id}
                  item={item}
                  qtyInCart={qtyByMenuItemId[item.id] ?? 0}
                  onSelect={handleProductSelectOrIncrement}
                  onIncrement={handleProductSelectOrIncrement}
                  onDecrement={handleProductDecrement}
                />
              ))}
            </div>
          )}
        </div>

        {/* In-flow Bottom Cart Bar (<lg) */}
        <div
          className={cn(
            "shrink-0 border-t border-border-subtle bg-surface px-4 py-3 shadow-[0_-4px_12px_rgba(15,23,42,0.06)] lg:hidden",
            totalQty === 0 && "hidden md:block",
          )}
        >
          {/* Mobile (<md) Cart Bar */}
          <div className="flex flex-col gap-1.5 md:hidden">
            <div className="flex items-center justify-between gap-2">
              <p className="min-w-0 truncate text-xs font-medium text-ink-secondary">
                {cartSummaryText}
              </p>
              <button
                type="button"
                onClick={() => setClearModalOpen(true)}
                className="-my-2 -mr-2 inline-flex min-h-11 shrink-0 cursor-pointer items-center rounded-lg px-2.5 text-xs font-semibold text-danger transition-colors hover:bg-danger-bg focus-visible:outline-2 focus-visible:outline-danger"
              >
                Hapus
              </button>
            </div>
            <button
              type="button"
              onClick={() => setCartSheetOpen(true)}
              className="flex min-h-12 w-full cursor-pointer items-center justify-between gap-3 rounded-xl bg-primary px-4 text-white transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <span className="inline-flex items-center gap-2 text-sm font-semibold">
                <ShoppingBag className="size-4 shrink-0" aria-hidden="true" />
                <span className="tabular-nums">Keranjang ({totalQty})</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-sm font-bold tabular-nums">
                {formatIdr(breakdown.grandTotalIdr)}
                <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
              </span>
            </button>
          </div>

          {/* Tablet Portrait (md–lg) Cart Bar */}
          <button
            type="button"
            onClick={() => setMobileTicketOpen(true)}
            className="hidden min-h-12 w-full cursor-pointer items-center justify-between gap-3 rounded-xl bg-primary px-4 text-white transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary md:flex"
          >
            <span className="inline-flex items-center gap-2 text-sm font-semibold">
              <ShoppingBag className="size-4 shrink-0" aria-hidden="true" />
              <span className="tabular-nums">Detail Pesanan ({totalQty})</span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-sm font-bold tabular-nums">
              {formatIdr(breakdown.grandTotalIdr)}
              <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
            </span>
          </button>
        </div>
      </section>

      {/* Persistent Desktop/Landscape Right Order Ticket (lg+) */}
      <aside
        aria-label="Panel pesanan"
        className="hidden h-full w-[400px] shrink-0 border-l border-border-subtle bg-surface lg:block"
      >
        <OrderTicketPanel
          onEditLine={handleEditTicketLine}
          onDecrementLine={handleDecrementTicketLine}
          onRequestClearCart={() => setClearModalOpen(true)}
        />
      </aside>

      {/* Mobile Cart Sheet (M04) */}
      <MobileCartSheet
        open={isMobile && cartSheetOpen}
        onClose={() => setCartSheetOpen(false)}
        onEditLine={handleEditTicketLine}
        onDecrementLine={handleDecrementTicketLine}
        onRequestClearCart={() => setClearModalOpen(true)}
        onProceedToDetail={handleProceedToDetail}
      />

      {/* Slide-Over / Full-Screen Order Ticket Drawer (M05 on <md, Right Drawer on md–lg) */}
      <SlideOverDrawer
        open={mobileTicketOpen}
        onClose={() => setMobileTicketOpen(false)}
        title={isMobile ? "Detail Pesanan" : "Pesanan"}
        description={isMobile ? undefined : `${totalQty} item dipilih`}
        mobileVariant="fullscreen"
        headerActions={
          isMobile ? (
            <button
              type="button"
              disabled={totalQty === 0}
              onClick={() => setClearModalOpen(true)}
              aria-label="Kosongkan pesanan"
              className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-xl text-danger transition-colors hover:bg-danger-bg focus-visible:outline-2 focus-visible:outline-danger disabled:pointer-events-none disabled:opacity-40"
            >
              <Trash2 className="size-5" aria-hidden="true" />
            </button>
          ) : undefined
        }
        width="md"
        bodyClassName="overflow-hidden p-0"
      >
        <OrderTicketPanel
          hideHeaderTitle
          layout={isMobile ? "mobile-screen" : "panel"}
          onAddMore={() => setMobileTicketOpen(false)}
          onEditLine={handleEditTicketLine}
          onDecrementLine={handleDecrementTicketLine}
          onRequestClearCart={() => setClearModalOpen(true)}
        />
      </SlideOverDrawer>

      {/* Variant Picker Modal */}
      {pickerTarget ? (
        <VariantPickerModal
          key={pickerTarget.instanceKey}
          open
          mode={pickerTarget.mode}
          item={pickerTarget.item}
          initialLine={pickerTarget.line}
          onClose={() => setPickerTarget(null)}
          onConfirm={handleConfirmPicker}
        />
      ) : null}

      {/* Clear Cart Confirmation Modal */}
      <Modal
        open={clearModalOpen}
        onClose={() => setClearModalOpen(false)}
        mobileSheet
        title="Kosongkan pesanan?"
        description="Semua item, diskon, dan catatan pada tiket aktif akan dihapus."
        footer={
          <>
            <Button variant="outlined" onClick={() => setClearModalOpen(false)}>
              Batal
            </Button>
            <Button variant="destructive" onClick={handleConfirmClearCart}>
              Kosongkan
            </Button>
          </>
        }
      >
        <p className="text-sm text-ink-secondary">
          Tindakan ini hanya menghapus tiket yang sedang aktif dan tidak
          mempengaruhi riwayat transaksi tersimpan.
        </p>
      </Modal>
    </div>
  );
}

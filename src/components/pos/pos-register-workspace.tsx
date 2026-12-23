"use client";

import { ArrowRight, ShoppingBag } from "lucide-react";
import { useMemo, useState } from "react";
import { useCart } from "@/components/pos/cart-provider";
import { CatalogEmptyState } from "@/components/pos/catalog-empty-state";
import { CatalogHeader } from "@/components/pos/catalog-header";
import { CatalogToolbar } from "@/components/pos/catalog-toolbar";
import { OrderTicketPanel } from "@/components/pos/order-ticket-panel";
import { ProductCard } from "@/components/pos/product-card";
import { VariantPickerModal } from "@/components/pos/variant-picker-modal";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { SlideOverDrawer } from "@/components/ui/slide-over-drawer";
import { useToast } from "@/components/ui/toast";
import { formatIdr } from "@/lib/format";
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

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategoryId, setSelectedCategoryId] = useState("ALL");
  const [pickerTarget, setPickerTarget] = useState<PickerTarget | null>(null);
  const [clearModalOpen, setClearModalOpen] = useState(false);
  const [mobileTicketOpen, setMobileTicketOpen] = useState(false);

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
    setMobileTicketOpen(false);
    showToast("Pesanan dikosongkan.", "info");
  };

  return (
    <div className="flex h-full min-h-0 bg-canvas">
      {/* Center Catalog Pane */}
      <section className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="flex shrink-0 flex-col gap-4 px-5 pt-5 pb-3">
          <CatalogHeader storeName={data.store.name} />
          <CatalogToolbar
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            categories={data.categories}
            selectedCategoryId={selectedCategoryId}
            onSelectCategory={setSelectedCategoryId}
            filteredCount={filteredItems.length}
          />
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 pt-1 pb-24 lg:pb-6">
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
            <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-3">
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

      {/* Floating Bottom Cart Bar (<lg Tablet Portrait Fallback) */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border-subtle bg-surface/95 px-4 py-3 pl-[104px] shadow-lg backdrop-blur-xs lg:hidden">
        <button
          type="button"
          onClick={() => setMobileTicketOpen(true)}
          className="flex min-h-12 w-full cursor-pointer items-center justify-between gap-3 rounded-xl bg-primary px-4 text-white transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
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

      {/* Slide-Over Order Ticket Drawer (<lg) */}
      <SlideOverDrawer
        open={mobileTicketOpen}
        onClose={() => setMobileTicketOpen(false)}
        title="Pesanan"
        description={`${totalQty} item dipilih`}
        width="md"
        className="[&>div:nth-child(2)]:overflow-hidden [&>div:nth-child(2)]:p-0"
      >
        <OrderTicketPanel
          hideHeaderTitle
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

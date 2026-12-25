"use client";

import { ArrowRight, ShoppingBag, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useCart } from "@/components/pos/cart-provider";
import { CategoryIcon } from "@/components/pos/category-icon";
import { CatalogEmptyState } from "@/components/pos/catalog-empty-state";
import { CatalogHeader } from "@/components/pos/catalog-header";
import {
  CatalogToolbar,
  type CatalogViewMode,
} from "@/components/pos/catalog-toolbar";
import { MobileCartSheet } from "@/components/pos/mobile-cart-sheet";
import { OrderTicketPanel } from "@/components/pos/order-ticket-panel";
import { PortraitStickyCartBar } from "@/components/pos/portrait-sticky-cart-bar";
import { ProductCard } from "@/components/pos/product-card";
import { ProductListRow } from "@/components/pos/product-list-row";
import { VariantPickerModal } from "@/components/pos/variant-picker-modal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { SlideOverDrawer } from "@/components/ui/slide-over-drawer";
import { useToast } from "@/components/ui/toast";
import { cn, formatIdr } from "@/lib/format";
import { useIsMobile } from "@/lib/hooks/use-media-query";
import { useI18n } from "@/lib/i18n/i18n-provider";
import { getCategoryToneStyle } from "@/lib/pos/category-tone";
import type {
  CartLine,
  OrderDetailDto,
  PosCategory,
  PosMenuItem,
  PosRegisterData,
  SelectedVariantOption,
} from "@/lib/pos/types";
import { formatWeightGrams } from "@/lib/pos/weight";

const VIEW_MODE_STORAGE_KEY = "paman-kasir-view-mode";
const VIEW_MODE_CHANGE_EVENT = "paman-kasir-view-mode-change";

function subscribeViewMode(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(VIEW_MODE_CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(VIEW_MODE_CHANGE_EVENT, callback);
  };
}

function getViewModeSnapshot(): CatalogViewMode {
  try {
    return window.localStorage.getItem(VIEW_MODE_STORAGE_KEY) === "list"
      ? "list"
      : "grid";
  } catch {
    return "grid";
  }
}

function getViewModeServerSnapshot(): CatalogViewMode {
  return "grid";
}

interface PickerTarget {
  mode: "add" | "edit";
  item: PosMenuItem;
  line?: CartLine;
  instanceKey: string;
}

export interface PosRegisterWorkspaceProps {
  data: PosRegisterData;
  initialEditOrder?: OrderDetailDto | null;
}

export function PosRegisterWorkspace({
  data,
  initialEditOrder = null,
}: PosRegisterWorkspaceProps) {
  const router = useRouter();
  const {
    state,
    breakdown,
    totalQty,
    qtyByMenuItemId,
    addOrIncrementSimpleItem,
    upsertConfiguredLine,
    decrementLine,
    decrementLatestByMenuItem,
    loadOpenOrder,
    clearCart,
  } = useCart();
  const { showToast } = useToast();
  const { t, language } = useI18n();
  const isEn = language === "EN";
  const isMobile = useIsMobile();

  const loadedEditOrderIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!initialEditOrder) return;
    if (loadedEditOrderIdRef.current === initialEditOrder.id) return;
    loadedEditOrderIdRef.current = initialEditOrder.id;

    loadOpenOrder(initialEditOrder, data.menuItems);
    showToast(
      t("pos.openBillLoaded", { orderNumber: initialEditOrder.orderNumber }),
      "info",
    );
    router.replace("/kasir", { scroll: false });
  }, [initialEditOrder, data.menuItems, loadOpenOrder, showToast, t, router]);

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategoryId, setSelectedCategoryId] = useState("ALL");
  const [viewModeOverride, setViewModeOverride] =
    useState<CatalogViewMode | null>(null);
  const storedViewMode = useSyncExternalStore(
    subscribeViewMode,
    getViewModeSnapshot,
    getViewModeServerSnapshot,
  );
  const viewMode = viewModeOverride ?? storedViewMode;
  const [pickerTarget, setPickerTarget] = useState<PickerTarget | null>(null);

  const handleViewModeChange = (mode: CatalogViewMode) => {
    setViewModeOverride(mode);
    try {
      window.localStorage.setItem(VIEW_MODE_STORAGE_KEY, mode);
      window.dispatchEvent(new Event(VIEW_MODE_CHANGE_EVENT));
    } catch {
      // Ignore quota / privacy mode failures; local override still applies
    }
  };
  const [clearModalOpen, setClearModalOpen] = useState(false);
  const [cartSheetOpen, setCartSheetOpen] = useState(false);
  const [mobileTicketOpen, setMobileTicketOpen] = useState(false);

  // Auto-close portrait/mobile drawers when rotating back to landscape (lg+)
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mql = window.matchMedia("(min-width: 1024px)");
    const handleChange = (e: MediaQueryListEvent) => {
      if (e.matches) {
        setMobileTicketOpen(false);
        setCartSheetOpen(false);
      }
    };
    mql.addEventListener("change", handleChange);
    return () => mql.removeEventListener("change", handleChange);
  }, []);

  const cartSummaryText = useMemo(
    () =>
      state.items
        .map((line) =>
          line.pricingMode === "WEIGHT" && line.weightGrams && line.weightUnit
            ? `${line.name} (${formatWeightGrams(line.weightGrams, line.weightUnit, language)})`
            : `${line.qty}× ${line.name}`,
        )
        .join(", "),
    [state.items, language],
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

  const groupedByCategory = useMemo(() => {
    if (selectedCategoryId !== "ALL") return null;
    const byCategoryId = new Map<string, PosMenuItem[]>();
    for (const item of filteredItems) {
      const list = byCategoryId.get(item.categoryId);
      if (list) {
        list.push(item);
      } else {
        byCategoryId.set(item.categoryId, [item]);
      }
    }

    const sections: Array<{ category: PosCategory; items: PosMenuItem[] }> = [];
    for (const category of data.categories) {
      const items = byCategoryId.get(category.id);
      if (items && items.length > 0) {
        sections.push({ category, items });
      }
    }
    return sections;
  }, [data.categories, filteredItems, selectedCategoryId]);

  const openAddModal = (item: PosMenuItem) => {
    setPickerTarget({
      mode: "add",
      item,
      instanceKey: `add-${item.id}-${Date.now()}`,
    });
  };

  const handleProductSelectOrIncrement = (item: PosMenuItem) => {
    if (item.pricingMode === "WEIGHT" || item.variantGroups.length > 0) {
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
      showToast(t("pos.removedFromCart", { name: latestLine.name }), "info");
    }
  };

  const handleEditTicketLine = (line: CartLine) => {
    const liveItem = menuItemMap.get(line.menuItemId);
    if (!liveItem) {
      showToast(t("pos.itemUnavailableEdit", { name: line.name }), "error");
      return;
    }

    setPickerTarget({
      mode: "edit",
      item: liveItem,
      line,
      instanceKey: `edit-${line.lineKey}-${Date.now()}`,
    });
  };

  const handleDecrementTicketLine = (line: CartLine) => {
    decrementLine(line.lineKey);
    if (line.qty === 1) {
      showToast(t("pos.removedFromCart", { name: line.name }), "info");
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
    weightGrams?: number | null;
  }) => {
    upsertConfiguredLine(payload);
    setPickerTarget(null);
  };

  const handleConfirmClearCart = () => {
    clearCart();
    setClearModalOpen(false);
    setCartSheetOpen(false);
    setMobileTicketOpen(false);
    showToast(t("pos.cartCleared"), "info");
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
            viewMode={viewMode}
            onViewModeChange={handleViewModeChange}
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
          ) : groupedByCategory ? (
            <div className="flex flex-col gap-5">
              {groupedByCategory.map(({ category, items }) => {
                const tone = getCategoryToneStyle(category.colorTone);
                return (
                  <section
                    key={category.id}
                    aria-label={category.name}
                    className="flex flex-col gap-2.5"
                  >
                    <div className="flex items-center justify-between gap-2 px-0.5">
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className={cn(
                            "flex size-7 shrink-0 items-center justify-center rounded-lg",
                            tone.bgClass,
                          )}
                        >
                          <CategoryIcon
                            iconKey={category.iconKey}
                            className={cn("size-3.5", tone.fgClass)}
                          />
                        </span>
                        <h2 className="truncate text-sm font-semibold text-ink-primary">
                          {category.name}
                        </h2>
                      </div>
                      <span className="shrink-0 text-xs font-medium text-ink-muted tabular-nums">
                        {items.length} {isEn ? "items" : "menu"}
                      </span>
                    </div>

                    {viewMode === "list" ? (
                      <div className="flex flex-col gap-2.5">
                        {items.map((item) => (
                          <ProductListRow
                            key={item.id}
                            item={item}
                            qtyInCart={qtyByMenuItemId[item.id] ?? 0}
                            onSelect={handleProductSelectOrIncrement}
                            onIncrement={handleProductSelectOrIncrement}
                            onDecrement={handleProductDecrement}
                          />
                        ))}
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-3 md:gap-3.5 lg:grid-cols-3">
                        {items.map((item) => (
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
                  </section>
                );
              })}
            </div>
          ) : viewMode === "list" ? (
            <div className="flex flex-col gap-2.5">
              {filteredItems.map((item) => (
                <ProductListRow
                  key={item.id}
                  item={item}
                  qtyInCart={qtyByMenuItemId[item.id] ?? 0}
                  onSelect={handleProductSelectOrIncrement}
                  onIncrement={handleProductSelectOrIncrement}
                  onDecrement={handleProductDecrement}
                />
              ))}
            </div>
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
            "shrink-0 border-t border-border-subtle bg-surface px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-4px_12px_rgba(15,23,42,0.06)] lg:hidden",
            totalQty === 0 && "hidden",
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
                {t("common.delete")}
              </button>
            </div>
            <button
              type="button"
              onClick={() => setCartSheetOpen(true)}
              className="flex min-h-12 w-full cursor-pointer items-center justify-between gap-3 rounded-xl bg-primary px-4 text-white transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <span className="inline-flex items-center gap-2 text-sm font-semibold">
                <ShoppingBag className="size-4 shrink-0" aria-hidden="true" />
                <span className="tabular-nums">
                  {t("pos.cartBarSummary", { count: totalQty })}
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-sm font-bold tabular-nums">
                {formatIdr(breakdown.grandTotalIdr)}
                <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
              </span>
            </button>
          </div>

          {/* Tablet Portrait (md–lg) Cart Bar (FigCraft 17) */}
          <PortraitStickyCartBar
            totalQty={totalQty}
            summaryText={cartSummaryText}
            grandTotalIdr={breakdown.grandTotalIdr}
            onRequestClearCart={() => setClearModalOpen(true)}
            onOpenDrawer={() => setMobileTicketOpen(true)}
          />
        </div>
      </section>

      {/* Persistent Desktop/Landscape Right Order Ticket (lg+) */}
      <aside
        aria-label={t("pos.orderPanelAria")}
        className="hidden h-full w-[400px] shrink-0 border-l border-border-subtle bg-surface lg:block"
      >
        <OrderTicketPanel
          store={data.store}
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
        title={isMobile ? t("pos.ticketDetailTitle") : t("pos.ticketTitle")}
        titleBadge={
          !isMobile ? (
            <Badge variant="primary" className="shrink-0 tabular-nums">
              {t("common.itemCount", { count: totalQty })}
            </Badge>
          ) : undefined
        }
        mobileVariant="fullscreen"
        headerActions={
          <button
            type="button"
            disabled={totalQty === 0}
            onClick={() => setClearModalOpen(true)}
            aria-label={t("pos.clearCartAria")}
            className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-xl text-danger transition-colors hover:bg-danger-bg focus-visible:outline-2 focus-visible:outline-danger disabled:pointer-events-none disabled:opacity-40"
          >
            <Trash2 className="size-5" aria-hidden="true" />
          </button>
        }
        width="md"
        bodyClassName="overflow-hidden p-0"
      >
        <OrderTicketPanel
          store={data.store}
          hideHeaderBar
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
        title={t("pos.clearCartTitle")}
        description={t("pos.clearCartDesc")}
        footer={
          <>
            <Button variant="outlined" onClick={() => setClearModalOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button variant="destructive" onClick={handleConfirmClearCart}>
              {t("pos.clearCartConfirm")}
            </Button>
          </>
        }
      >
        <p className="text-sm text-ink-secondary">{t("pos.clearCartBody")}</p>
      </Modal>
    </div>
  );
}

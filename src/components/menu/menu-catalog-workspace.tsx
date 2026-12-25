"use client";

import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  ArrowDown,
  ArrowUp,
  GripVertical,
  Pencil,
  Plus,
  UtensilsCrossed,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useMemo, useState } from "react";
import { EditMenuDrawer } from "@/components/menu/edit-menu-drawer";
import { MenuPageHeader } from "@/components/menu/menu-page-header";
import { CategoryIcon } from "@/components/pos/category-icon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { SearchInput } from "@/components/ui/search-input";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/format";
import { useI18n } from "@/lib/i18n/i18n-provider";
import { formatMenuPrice } from "@/lib/pos/weight";
import type {
  MenuCatalogAdminData,
  MenuCategoryRefDto,
  MenuItemAdminDto,
} from "@/lib/menu/types";
import { getCategoryToneStyle } from "@/lib/pos/category-tone";

interface SortableMenuCardProps {
  item: MenuItemAdminDto;
  isEn: boolean;
  isSelectedForEdit: boolean;
  isToggling: boolean;
  canManageMenu: boolean;
  canToggleStatus: boolean;
  showReorderControls: boolean;
  reorderDisabled: boolean;
  activeLabel: string;
  inactiveLabel: string;
  onToggleActive: (item: MenuItemAdminDto, checked: boolean) => void;
  onEdit: (item: MenuItemAdminDto) => void;
}

function SortableMenuCard({
  item,
  isEn,
  isSelectedForEdit,
  isToggling,
  canManageMenu,
  canToggleStatus,
  showReorderControls,
  reorderDisabled,
  activeLabel,
  inactiveLabel,
  onToggleActive,
  onEdit,
}: SortableMenuCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: item.id,
    disabled: !showReorderControls || reorderDisabled,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const tone = getCategoryToneStyle(item.categoryColorTone);

  return (
    <article
      ref={setNodeRef}
      style={style}
      className={cn(
        "flex items-center gap-2.5 rounded-2xl border bg-surface p-3.5 transition-opacity",
        isSelectedForEdit
          ? "border-2 border-primary"
          : "border-border-subtle",
        !item.isActive && "opacity-75",
        isDragging && "z-20 border-primary shadow-lg ring-2 ring-primary/15",
      )}
    >
      {showReorderControls ? (
        <button
          type="button"
          {...attributes}
          {...listeners}
          disabled={reorderDisabled}
          aria-label={
            isEn
              ? `Drag to reorder ${item.name}`
              : `Seret untuk mengubah urutan ${item.name}`
          }
          className="-ml-1 inline-flex size-11 shrink-0 cursor-grab touch-none items-center justify-center rounded-xl text-ink-muted transition-colors hover:bg-surface-tonal hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-primary active:cursor-grabbing disabled:cursor-not-allowed disabled:opacity-40"
        >
          <GripVertical className="size-5" aria-hidden="true" />
        </button>
      ) : null}

      <div
        className={cn(
          "flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-xl",
          tone.bgClass,
        )}
      >
        {item.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={item.imageUrl}
            alt={item.name}
            className="size-full object-cover"
          />
        ) : (
          <CategoryIcon
            iconKey={item.categoryIconKey}
            className={cn("size-5", tone.fgClass)}
          />
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <h2 className="truncate text-sm font-semibold text-ink-primary">
            {item.name}
          </h2>
          <Badge
            variant={item.isActive ? "success" : "danger"}
            className="shrink-0"
          >
            {item.isActive ? activeLabel : inactiveLabel}
          </Badge>
        </div>
        <p className="mt-0.5 truncate text-xs font-medium text-ink-secondary tabular-nums">
          <span
            className={cn(
              "font-bold",
              item.isActive ? "text-primary" : "text-ink-primary",
            )}
          >
            {formatMenuPrice(item.priceIdr, item.pricingMode, item.weightUnit)}
          </span>
          {item.pricingMode === "WEIGHT" ? (
            <>
              {" • "}
              {isEn ? "By weight" : "Timbangan"}
            </>
          ) : null}
          {" • "}
          {item.variantGroupCount > 0
            ? isEn
              ? `${item.variantGroupCount} variant(s)`
              : `${item.variantGroupCount} varian`
            : isEn
              ? "No variants"
              : "Tanpa varian"}
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <Switch
          checked={item.isActive}
          onCheckedChange={(checked) => onToggleActive(item, checked)}
          disabled={!canToggleStatus || isToggling}
          aria-label={
            isEn
              ? `Enable ${item.name} in Register`
              : `Aktifkan ${item.name} di Kasir`
          }
        />
        {canManageMenu ? (
          <button
            type="button"
            onClick={() => onEdit(item)}
            aria-label={isEn ? `Edit ${item.name}` : `Ubah ${item.name}`}
            className="inline-flex size-11 cursor-pointer items-center justify-center rounded-full bg-surface-subtle text-ink-secondary transition-colors hover:bg-active-pill hover:text-on-primary-container focus-visible:outline-2 focus-visible:outline-primary"
          >
            <Pencil className="size-4" aria-hidden="true" />
          </button>
        ) : null}
      </div>
    </article>
  );
}

interface SortableMenuRowProps {
  item: MenuItemAdminDto;
  index: number;
  total: number;
  isEn: boolean;
  isSelectedForEdit: boolean;
  isToggling: boolean;
  canManageMenu: boolean;
  canToggleStatus: boolean;
  showReorderControls: boolean;
  showCategoryColumn: boolean;
  reorderDisabled: boolean;
  activeLabel: string;
  inactiveLabel: string;
  onMoveUp: (index: number) => void;
  onMoveDown: (index: number) => void;
  onToggleActive: (item: MenuItemAdminDto, checked: boolean) => void;
  onEdit: (item: MenuItemAdminDto) => void;
}

function SortableMenuRow({
  item,
  index,
  total,
  isEn,
  isSelectedForEdit,
  isToggling,
  canManageMenu,
  canToggleStatus,
  showReorderControls,
  showCategoryColumn,
  reorderDisabled,
  activeLabel,
  inactiveLabel,
  onMoveUp,
  onMoveDown,
  onToggleActive,
  onEdit,
}: SortableMenuRowProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: item.id,
    disabled: !showReorderControls || reorderDisabled,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const tone = getCategoryToneStyle(item.categoryColorTone);

  return (
    <tr
      ref={setNodeRef}
      style={style}
      className={cn(
        "transition-colors hover:bg-surface-subtle/70",
        isSelectedForEdit && "bg-primary-container/20",
        isDragging && "relative z-20 bg-surface shadow-lg",
      )}
    >
      {showReorderControls ? (
        <td className="w-12 py-3.5 pl-3 pr-0">
          <button
            type="button"
            {...attributes}
            {...listeners}
            disabled={reorderDisabled}
            aria-label={
              isEn
                ? `Drag to reorder ${item.name}`
                : `Seret untuk mengubah urutan ${item.name}`
            }
            className="inline-flex size-11 cursor-grab touch-none items-center justify-center rounded-xl text-ink-muted transition-colors hover:bg-surface-tonal hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-primary active:cursor-grabbing disabled:cursor-not-allowed disabled:opacity-40"
          >
            <GripVertical className="size-5" aria-hidden="true" />
          </button>
        </td>
      ) : null}

      <td className={cn("py-3.5 pr-4", showReorderControls ? "pl-2" : "pl-5")}>
        <div className="flex items-center gap-3.5">
          <div
            className={cn(
              "flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-xl",
              tone.bgClass,
            )}
          >
            {item.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={item.imageUrl}
                alt={item.name}
                className="size-full object-cover"
              />
            ) : (
              <CategoryIcon
                iconKey={item.categoryIconKey}
                className={cn("size-5", tone.fgClass)}
              />
            )}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-ink-primary">
              {item.name}
            </p>
            <p className="max-w-xs truncate text-xs text-ink-secondary">
              {item.description ||
                (isEn ? "No description" : "Tanpa deskripsi")}
            </p>
          </div>
        </div>
      </td>
      {showCategoryColumn ? (
        <td className="px-4 py-3.5 text-sm text-ink-secondary">
          {item.categoryName}
        </td>
      ) : null}
      <td
        className={cn(
          "px-4 py-3.5 text-sm font-bold whitespace-nowrap tabular-nums",
          item.isActive ? "text-primary" : "text-ink-primary",
        )}
      >
        <div className="flex items-center gap-1.5">
          <span>
            {formatMenuPrice(item.priceIdr, item.pricingMode, item.weightUnit)}
          </span>
          {item.pricingMode === "WEIGHT" ? (
            <Badge variant="neutral">
              {isEn ? "Weight" : "Timbangan"}
            </Badge>
          ) : null}
        </div>
      </td>
      <td className="px-4 py-3.5 text-sm whitespace-nowrap text-ink-secondary">
        {item.variantGroupCount > 0
          ? isEn
            ? `${item.variantGroupCount} variant group(s)`
            : `${item.variantGroupCount} grup varian`
          : isEn
            ? "No variants"
            : "Tanpa varian"}
      </td>
      <td className="px-4 py-3.5">
        <Badge variant={item.isActive ? "success" : "danger"}>
          {item.isActive ? activeLabel : inactiveLabel}
        </Badge>
      </td>
      <td className="px-4 py-3.5">
        <div className="flex justify-center">
          <Switch
            checked={item.isActive}
            onCheckedChange={(checked) => onToggleActive(item, checked)}
            disabled={!canToggleStatus || isToggling}
            aria-label={
              isEn
                ? `Enable ${item.name} in Register`
                : `Aktifkan ${item.name} di Kasir`
            }
          />
        </div>
      </td>
      {canManageMenu ? (
        <td className="px-5 py-3.5">
          <div className="flex items-center justify-end gap-1">
            {showReorderControls ? (
              <>
                <button
                  type="button"
                  onClick={() => onMoveUp(index)}
                  disabled={reorderDisabled || index === 0}
                  aria-label={
                    isEn
                      ? `Move ${item.name} up`
                      : `Naikkan urutan ${item.name}`
                  }
                  className="inline-flex size-11 cursor-pointer items-center justify-center rounded-xl text-ink-secondary transition-colors hover:bg-surface-tonal hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <ArrowUp className="size-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onMoveDown(index)}
                  disabled={reorderDisabled || index === total - 1}
                  aria-label={
                    isEn
                      ? `Move ${item.name} down`
                      : `Turunkan urutan ${item.name}`
                  }
                  className="inline-flex size-11 cursor-pointer items-center justify-center rounded-xl text-ink-secondary transition-colors hover:bg-surface-tonal hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <ArrowDown className="size-4" aria-hidden="true" />
                </button>
              </>
            ) : null}
            <button
              type="button"
              onClick={() => onEdit(item)}
              aria-label={isEn ? `Edit ${item.name}` : `Ubah ${item.name}`}
              className="inline-flex size-11 cursor-pointer items-center justify-center rounded-xl bg-surface-subtle text-ink-secondary transition-colors hover:bg-active-pill hover:text-on-primary-container focus-visible:outline-2 focus-visible:outline-primary"
            >
              <Pencil className="size-4" aria-hidden="true" />
            </button>
          </div>
        </td>
      ) : null}
    </tr>
  );
}

interface MenuCategorySectionProps {
  dndKeyPrefix: string;
  category: MenuCategoryRefDto | null;
  sectionItems: MenuItemAdminDto[];
  isEn: boolean;
  canManageMenu: boolean;
  canToggleStatus: boolean;
  showReorderControls: boolean;
  reorderDisabled: boolean;
  sensors: ReturnType<typeof useSensors>;
  drawerOpen: boolean;
  drawerMode: "create" | "edit";
  editingItemId: string | null;
  pendingToggleIds: Set<string>;
  activeLabel: string;
  inactiveLabel: string;
  tabVariantsLabel: string;
  editLabel: string;
  onDragEnd: (categoryId: string, sectionItems: MenuItemAdminDto[], event: DragEndEvent) => void;
  onMove: (categoryId: string, sectionItems: MenuItemAdminDto[], index: number, delta: -1 | 1) => void;
  onToggleActive: (item: MenuItemAdminDto, checked: boolean) => void;
  onEdit: (item: MenuItemAdminDto) => void;
}

function MenuCategorySection({
  dndKeyPrefix,
  category,
  sectionItems,
  isEn,
  canManageMenu,
  canToggleStatus,
  showReorderControls,
  reorderDisabled,
  sensors,
  drawerOpen,
  drawerMode,
  editingItemId,
  pendingToggleIds,
  activeLabel,
  inactiveLabel,
  tabVariantsLabel,
  editLabel,
  onDragEnd,
  onMove,
  onToggleActive,
  onEdit,
}: MenuCategorySectionProps) {
  const sectionCategoryId = category?.id ?? sectionItems[0]?.categoryId ?? "";
  const sectionReorderDisabled = reorderDisabled || sectionItems.length < 2;
  const tone = category ? getCategoryToneStyle(category.colorTone) : null;

  return (
    <section
      aria-label={category?.name}
      className="flex flex-col gap-2.5"
    >
      {category && tone ? (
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
            {sectionItems.length} {isEn ? "items" : "menu"}
          </span>
        </div>
      ) : null}

      {/* Mobile & Tablet Portrait Card List (<lg) */}
      <div className="flex flex-col gap-2.5 lg:hidden">
        <DndContext
          id={`${dndKeyPrefix}-mobile`}
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={(event) =>
            onDragEnd(sectionCategoryId, sectionItems, event)
          }
        >
          <SortableContext
            items={sectionItems.map((item) => item.id)}
            strategy={verticalListSortingStrategy}
          >
            {sectionItems.map((item) => (
              <SortableMenuCard
                key={item.id}
                item={item}
                isEn={isEn}
                isSelectedForEdit={
                  drawerOpen &&
                  drawerMode === "edit" &&
                  editingItemId === item.id
                }
                isToggling={pendingToggleIds.has(item.id)}
                canManageMenu={canManageMenu}
                canToggleStatus={canToggleStatus}
                showReorderControls={showReorderControls}
                reorderDisabled={sectionReorderDisabled}
                activeLabel={activeLabel}
                inactiveLabel={inactiveLabel}
                onToggleActive={onToggleActive}
                onEdit={onEdit}
              />
            ))}
          </SortableContext>
        </DndContext>
      </div>

      {/* Desktop/Landscape Catalog Table (lg+) */}
      <div className="hidden overflow-hidden rounded-2xl border border-border-subtle bg-surface lg:block">
        <div className="overflow-x-auto">
          <DndContext
            id={`${dndKeyPrefix}-desktop`}
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={(event) =>
              onDragEnd(sectionCategoryId, sectionItems, event)
            }
          >
            <table className="w-full min-w-[780px] border-collapse text-left">
              <thead>
                <tr className="border-b border-border-subtle bg-surface-subtle text-xs font-semibold text-ink-secondary">
                  {showReorderControls ? (
                    <th className="w-12 py-3.5 pl-3 pr-0">
                      <span className="sr-only">
                        {isEn ? "Reorder" : "Urutkan"}
                      </span>
                    </th>
                  ) : null}
                  <th
                    className={cn(
                      "py-3.5 pr-4",
                      showReorderControls ? "pl-2" : "pl-5",
                    )}
                  >
                    {isEn ? "Item" : "Menu"}
                  </th>
                  {!category ? (
                    <th className="px-4 py-3.5">
                      {isEn ? "Category" : "Kategori"}
                    </th>
                  ) : null}
                  <th className="px-4 py-3.5">{isEn ? "Price" : "Harga"}</th>
                  <th className="px-4 py-3.5">{tabVariantsLabel}</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5 text-center">
                    {isEn ? "Active in Register" : "Aktif di Kasir"}
                  </th>
                  {canManageMenu ? (
                    <th className="px-5 py-3.5 text-right">{editLabel}</th>
                  ) : null}
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                <SortableContext
                  items={sectionItems.map((item) => item.id)}
                  strategy={verticalListSortingStrategy}
                >
                  {sectionItems.map((item, index) => (
                    <SortableMenuRow
                      key={item.id}
                      item={item}
                      index={index}
                      total={sectionItems.length}
                      isEn={isEn}
                      isSelectedForEdit={
                        drawerOpen &&
                        drawerMode === "edit" &&
                        editingItemId === item.id
                      }
                      isToggling={pendingToggleIds.has(item.id)}
                      canManageMenu={canManageMenu}
                      canToggleStatus={canToggleStatus}
                      showReorderControls={showReorderControls}
                      showCategoryColumn={!category}
                      reorderDisabled={sectionReorderDisabled}
                      activeLabel={activeLabel}
                      inactiveLabel={inactiveLabel}
                      onMoveUp={(idx) =>
                        onMove(sectionCategoryId, sectionItems, idx, -1)
                      }
                      onMoveDown={(idx) =>
                        onMove(sectionCategoryId, sectionItems, idx, 1)
                      }
                      onToggleActive={onToggleActive}
                      onEdit={onEdit}
                    />
                  ))}
                </SortableContext>
              </tbody>
            </table>
          </DndContext>
        </div>
      </div>
    </section>
  );
}

export interface MenuCatalogWorkspaceProps {
  initialData: MenuCatalogAdminData;
  canManageMenu: boolean;
  canToggleStatus: boolean;
}

export function MenuCatalogWorkspace({
  initialData,
  canManageMenu,
  canToggleStatus,
}: MenuCatalogWorkspaceProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const { t, language } = useI18n();
  const isEn = language === "EN";
  const dndId = useId();

  const [items, setItems] = useState<MenuItemAdminDto[]>(initialData.items);
  const [search, setSearch] = useState("");
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>("ALL");
  const [pendingToggleIds, setPendingToggleIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [isReordering, setIsReordering] = useState(false);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState<"create" | "edit">("create");
  const [editingItem, setEditingItem] = useState<MenuItemAdminDto | null>(null);

  const sensors = useSensors(
    useSensor(MouseSensor, {
      activationConstraint: { distance: 6 },
    }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 200, tolerance: 6 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const isSearching = search.trim().length > 0;
  const showReorderControls = canManageMenu;
  const reorderDisabled = !canManageMenu || isSearching || isReordering;

  const activeCount = useMemo(
    () => items.filter((item) => item.isActive).length,
    [items],
  );

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (
        selectedCategoryId !== "ALL" &&
        item.categoryId !== selectedCategoryId
      ) {
        return false;
      }
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.categoryName.toLowerCase().includes(q)
      );
    });
  }, [items, search, selectedCategoryId]);

  const groupedSections = useMemo(() => {
    if (selectedCategoryId !== "ALL") return null;

    const byCategoryId = new Map<string, MenuItemAdminDto[]>();
    for (const item of filteredItems) {
      const list = byCategoryId.get(item.categoryId);
      if (list) {
        list.push(item);
      } else {
        byCategoryId.set(item.categoryId, [item]);
      }
    }

    const sections: Array<{
      category: MenuCategoryRefDto;
      items: MenuItemAdminDto[];
    }> = [];
    for (const category of initialData.categories) {
      const catItems = byCategoryId.get(category.id);
      if (catItems && catItems.length > 0) {
        sections.push({ category, items: catItems });
      }
    }
    return sections;
  }, [filteredItems, initialData.categories, selectedCategoryId]);

  const sortItems = (list: MenuItemAdminDto[]) => {
    const catOrder = new Map(
      initialData.categories.map((c, idx) => [c.id, idx]),
    );
    return [...list].sort((a, b) => {
      const orderDiff =
        (catOrder.get(a.categoryId) ?? 999) -
        (catOrder.get(b.categoryId) ?? 999);
      if (orderDiff !== 0) return orderDiff;
      const sortDiff = a.sortOrder - b.sortOrder;
      if (sortDiff !== 0) return sortDiff;
      return a.name.localeCompare(b.name, "id");
    });
  };

  const persistOrder = async (
    categoryId: string,
    previousAllItems: MenuItemAdminDto[],
    reorderedCategoryItems: MenuItemAdminDto[],
  ) => {
    const optimisticMap = new Map(
      reorderedCategoryItems.map((item, idx) => [
        item.id,
        { ...item, sortOrder: idx + 1 },
      ]),
    );
    setItems(
      sortItems(
        previousAllItems.map((row) => optimisticMap.get(row.id) ?? row),
      ),
    );
    setIsReordering(true);

    try {
      const res = await fetch("/api/menu-items/reorder", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          categoryId,
          orderedIds: reorderedCategoryItems.map((item) => item.id),
        }),
      });
      const data = (await res.json().catch(() => null)) as
        | MenuItemAdminDto[]
        | { error?: string }
        | null;

      if (!res.ok || !Array.isArray(data)) {
        setItems(previousAllItems);
        const msg =
          data && !Array.isArray(data)
            ? data.error
            : isEn
              ? "Failed to save menu order."
              : "Gagal menyimpan urutan menu.";
        showToast(
          msg ??
            (isEn
              ? "Failed to save menu order."
              : "Gagal menyimpan urutan menu."),
          "error",
        );
        return;
      }

      const updatedById = new Map(data.map((row) => [row.id, row]));
      setItems((prev) =>
        sortItems(prev.map((row) => updatedById.get(row.id) ?? row)),
      );
      showToast(
        isEn ? "Menu order updated." : "Urutan menu berhasil diperbarui.",
        "success",
      );
      router.refresh();
    } catch {
      setItems(previousAllItems);
      showToast(
        isEn
          ? "Network error. Order reverted."
          : "Terjadi gangguan jaringan. Urutan dikembalikan.",
        "error",
      );
    } finally {
      setIsReordering(false);
    }
  };

  const handleDragEnd = (
    categoryId: string,
    sectionItems: MenuItemAdminDto[],
    event: DragEndEvent,
  ) => {
    if (reorderDisabled || !categoryId || sectionItems.length < 2) return;
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = sectionItems.findIndex((item) => item.id === active.id);
    const newIndex = sectionItems.findIndex((item) => item.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;

    const previousAll = items;
    const reordered = arrayMove(sectionItems, oldIndex, newIndex);
    void persistOrder(categoryId, previousAll, reordered);
  };

  const handleMove = (
    categoryId: string,
    sectionItems: MenuItemAdminDto[],
    index: number,
    delta: -1 | 1,
  ) => {
    if (reorderDisabled || !categoryId || sectionItems.length < 2) return;
    const targetIndex = index + delta;
    if (targetIndex < 0 || targetIndex >= sectionItems.length) return;

    const previousAll = items;
    const reordered = arrayMove(sectionItems, index, targetIndex);
    void persistOrder(categoryId, previousAll, reordered);
  };

  const openCreateDrawer = () => {
    setDrawerMode("create");
    setEditingItem(null);
    setDrawerOpen(true);
  };

  const openEditDrawer = (item: MenuItemAdminDto) => {
    setDrawerMode("edit");
    setEditingItem(item);
    setDrawerOpen(true);
  };

  const handleToggleActive = async (
    item: MenuItemAdminDto,
    nextActive: boolean,
  ) => {
    if (pendingToggleIds.has(item.id)) return;

    // Optimistic update
    setItems((prev) =>
      prev.map((row) =>
        row.id === item.id ? { ...row, isActive: nextActive } : row,
      ),
    );
    setPendingToggleIds((prev) => new Set(prev).add(item.id));

    try {
      const res = await fetch(`/api/menu-items/${item.id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: nextActive }),
      });

      const data = (await res.json().catch(() => null)) as
        | (MenuItemAdminDto & { error?: string })
        | null;

      if (!res.ok || !data || data.error) {
        // Revert optimistic update
        setItems((prev) =>
          prev.map((row) =>
            row.id === item.id ? { ...row, isActive: item.isActive } : row,
          ),
        );
        showToast(
          data?.error ??
            (isEn
              ? "Failed to update item status."
              : "Gagal mengubah status menu."),
          "error",
        );
        return;
      }

      setItems((prev) => prev.map((row) => (row.id === data.id ? data : row)));
      showToast(
        nextActive
          ? isEn
            ? `"${item.name}" is now active in Register.`
            : `"${item.name}" aktif di Kasir.`
          : isEn
            ? `"${item.name}" is now hidden from Register.`
            : `"${item.name}" disembunyikan dari Kasir.`,
        "success",
      );
      router.refresh();
    } catch {
      setItems((prev) =>
        prev.map((row) =>
          row.id === item.id ? { ...row, isActive: item.isActive } : row,
        ),
      );
      showToast(
        isEn
          ? "Network error. Status reverted."
          : "Terjadi gangguan jaringan. Status dikembalikan.",
        "error",
      );
    } finally {
      setPendingToggleIds((prev) => {
        const next = new Set(prev);
        next.delete(item.id);
        return next;
      });
    }
  };

  const handleSaved = (saved: MenuItemAdminDto, mode: "create" | "edit") => {
    setItems((prev) =>
      sortItems(
        mode === "edit"
          ? prev.map((row) => (row.id === saved.id ? saved : row))
          : [...prev, saved],
      ),
    );
    router.refresh();
  };

  const handleDeleted = (deletedId: string) => {
    setItems((prev) => {
      const target = prev.find((row) => row.id === deletedId);
      const remaining = prev.filter((row) => row.id !== deletedId);
      if (!target) return remaining;

      let seq = 0;
      return remaining.map((row) => {
        if (row.categoryId !== target.categoryId) return row;
        seq += 1;
        return { ...row, sortOrder: seq };
      });
    });
    router.refresh();
  };

  const activeLabel = t("common.active");
  const inactiveLabel = t("common.inactive");
  const tabVariantsLabel = t("menu.tabVariants");
  const editLabel = t("common.edit");

  return (
    <>
      <MenuPageHeader
        subtitle={`${items.length} ${isEn ? "items" : "menu"} • ${activeCount} ${isEn ? "active" : "aktif"} • ${initialData.storeName}`}
        action={
          canManageMenu ? (
            <Button
              variant="primary"
              onClick={openCreateDrawer}
              className="rounded-full px-4 md:px-5"
            >
              <Plus className="size-4" aria-hidden="true" />
              <span className="md:hidden">{t("common.add")}</span>
              <span className="hidden md:inline">{t("menu.addItem")}</span>
            </Button>
          ) : undefined
        }
      />

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 md:px-6 md:py-5">
        {/* Toolbar */}
        <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center md:justify-between">
          <div className="flex min-w-0 flex-1 flex-col gap-2.5 md:flex-row md:flex-wrap md:items-center">
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder={t("menu.searchPlaceholder")}
              className="w-full md:max-w-xs"
            />

            <div className="-mx-4 scrollbar-none flex flex-nowrap items-center gap-2 overflow-x-auto px-4 pb-0.5 md:mx-0 md:flex-wrap md:overflow-visible md:px-0 md:pb-0">
              <Chip
                selected={selectedCategoryId === "ALL"}
                onClick={() => setSelectedCategoryId("ALL")}
              >
                {t("common.all")}
              </Chip>
              {initialData.categories.map((cat) => (
                <Chip
                  key={cat.id}
                  selected={selectedCategoryId === cat.id}
                  onClick={() => setSelectedCategoryId(cat.id)}
                >
                  {cat.name}
                </Chip>
              ))}
            </div>
          </div>

          <div className="flex flex-col items-start gap-1 md:items-end">
            <p className="hidden text-xs font-medium whitespace-nowrap text-ink-secondary tabular-nums md:block">
              {isEn
                ? `Showing ${filteredItems.length} of ${items.length} items`
                : `Menampilkan ${filteredItems.length} dari ${items.length} menu`}
            </p>
            {canManageMenu && items.length > 1 ? (
              <p className="text-xs font-medium text-ink-secondary">
                {isSearching ? (
                  isEn ? (
                    "Clear search to reorder"
                  ) : (
                    "Hapus pencarian untuk mengubah urutan"
                  )
                ) : (
                  <>
                    <span className="lg:hidden">
                      {isEn
                        ? "Drag handle on the left to reorder items within each category"
                        : "Seret pegangan kiri untuk mengatur urutan menu per kategori"}
                    </span>
                    <span className="hidden lg:inline">
                      {isEn
                        ? "Drag or use arrows to reorder items within each category"
                        : "Seret atau gunakan tombol panah untuk mengatur urutan menu per kategori"}
                    </span>
                  </>
                )}
              </p>
            ) : null}
          </div>
        </div>

        {filteredItems.length === 0 ? (
          <div className="mt-4 flex flex-col items-center justify-center rounded-2xl border border-border-subtle bg-surface px-6 py-16 text-center">
            <span className="flex size-14 items-center justify-center rounded-2xl bg-surface-tonal text-ink-muted">
              <UtensilsCrossed className="size-6" aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-base font-semibold text-ink-primary">
              {items.length === 0
                ? t("menu.emptyTitle")
                : t("pos.noResultsTitle")}
            </h2>
            <p className="mt-1 max-w-sm text-sm text-ink-secondary">
              {items.length === 0
                ? t("menu.emptyDesc")
                : t("pos.noResultsDesc")}
            </p>
            {items.length === 0 ? (
              canManageMenu ? (
                <Button
                  variant="primary"
                  onClick={openCreateDrawer}
                  className="mt-5 rounded-full"
                >
                  <Plus className="size-4" aria-hidden="true" />
                  {t("menu.addItem")}
                </Button>
              ) : null
            ) : (
              <Button
                variant="outlined"
                onClick={() => {
                  setSearch("");
                  setSelectedCategoryId("ALL");
                }}
                className="mt-5 rounded-full"
              >
                {t("common.resetFilter")}
              </Button>
            )}
          </div>
        ) : groupedSections ? (
          <div className="mt-4 flex flex-col gap-6">
            {groupedSections.map(({ category, items: sectionItems }) => (
              <MenuCategorySection
                key={category.id}
                dndKeyPrefix={`${dndId}-${category.id}`}
                category={category}
                sectionItems={sectionItems}
                isEn={isEn}
                canManageMenu={canManageMenu}
                canToggleStatus={canToggleStatus}
                showReorderControls={showReorderControls}
                reorderDisabled={reorderDisabled}
                sensors={sensors}
                drawerOpen={drawerOpen}
                drawerMode={drawerMode}
                editingItemId={editingItem?.id ?? null}
                pendingToggleIds={pendingToggleIds}
                activeLabel={activeLabel}
                inactiveLabel={inactiveLabel}
                tabVariantsLabel={tabVariantsLabel}
                editLabel={editLabel}
                onDragEnd={handleDragEnd}
                onMove={handleMove}
                onToggleActive={handleToggleActive}
                onEdit={openEditDrawer}
              />
            ))}
          </div>
        ) : (
          <div className="mt-4">
            <MenuCategorySection
              dndKeyPrefix={`${dndId}-single-${selectedCategoryId}`}
              category={null}
              sectionItems={filteredItems}
              isEn={isEn}
              canManageMenu={canManageMenu}
              canToggleStatus={canToggleStatus}
              showReorderControls={showReorderControls}
              reorderDisabled={reorderDisabled}
              sensors={sensors}
              drawerOpen={drawerOpen}
              drawerMode={drawerMode}
              editingItemId={editingItem?.id ?? null}
              pendingToggleIds={pendingToggleIds}
              activeLabel={activeLabel}
              inactiveLabel={inactiveLabel}
              tabVariantsLabel={tabVariantsLabel}
              editLabel={editLabel}
              onDragEnd={handleDragEnd}
              onMove={handleMove}
              onToggleActive={handleToggleActive}
              onEdit={openEditDrawer}
            />
          </div>
        )}
      </div>

      {canManageMenu ? (
        <EditMenuDrawer
          open={drawerOpen}
          mode={drawerMode}
          item={editingItem}
          categories={initialData.categories}
          variantGroups={initialData.variantGroups}
          onClose={() => setDrawerOpen(false)}
          onSaved={handleSaved}
          onDeleted={handleDeleted}
        />
      ) : null}
    </>
  );
}

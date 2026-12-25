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
  Tags,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useMemo, useState } from "react";
import { EditCategoryDrawer } from "@/components/menu/edit-category-drawer";
import { MenuPageHeader } from "@/components/menu/menu-page-header";
import { CategoryIcon } from "@/components/pos/category-icon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SearchInput } from "@/components/ui/search-input";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/format";
import { useI18n } from "@/lib/i18n/i18n-provider";
import type { CategoriesAdminData, CategoryAdminDto } from "@/lib/menu/types";
import { getCategoryToneStyle } from "@/lib/pos/category-tone";

interface SortableCategoryRowProps {
  category: CategoryAdminDto;
  index: number;
  total: number;
  isSelected: boolean;
  reorderDisabled: boolean;
  canManageMenu: boolean;
  onMoveUp: (index: number) => void;
  onMoveDown: (index: number) => void;
  onEdit: (category: CategoryAdminDto) => void;
}

function SortableCategoryRow({
  category,
  index,
  total,
  isSelected,
  reorderDisabled,
  canManageMenu,
  onMoveUp,
  onMoveDown,
  onEdit,
}: SortableCategoryRowProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: category.id, disabled: reorderDisabled });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const tone = getCategoryToneStyle(category.colorTone);

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "flex items-center gap-2.5 rounded-2xl border bg-surface px-3 py-3 transition-colors md:gap-3 md:px-4 md:py-3.5",
        isSelected
          ? "border-2 border-primary"
          : "border-border-subtle hover:border-border-strong",
        isDragging && "z-20 border-primary shadow-lg ring-2 ring-primary/15",
      )}
    >
      {/* Drag Handle */}
      <button
        type="button"
        {...attributes}
        {...listeners}
        disabled={reorderDisabled}
        aria-label={`Seret untuk mengubah urutan ${category.name}`}
        className="inline-flex size-11 shrink-0 cursor-grab touch-none items-center justify-center rounded-xl text-ink-muted transition-colors hover:bg-surface-tonal hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-primary active:cursor-grabbing disabled:cursor-not-allowed disabled:opacity-40"
      >
        <GripVertical className="size-5" aria-hidden="true" />
      </button>

      {/* Category Tinted Icon */}
      <div
        className={cn(
          "flex size-11 shrink-0 items-center justify-center rounded-xl",
          tone.bgClass,
        )}
      >
        <CategoryIcon
          iconKey={category.iconKey}
          className={cn("size-5", tone.fgClass)}
        />
      </div>

      {/* Info */}
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-ink-primary">
          {category.name}
        </p>
        <p className="mt-0.5 text-xs text-ink-secondary tabular-nums">
          <span className="md:hidden">
            {category.menuItemCount} menu • Urutan #{category.sortOrder}
          </span>
          <span className="hidden md:inline">
            {category.menuItemCount} menu tertaut • Urutan #{category.sortOrder}
          </span>
        </p>
      </div>

      {/* Right Controls */}
      <div className="flex shrink-0 items-center gap-1.5">
        <Badge variant="neutral" className="hidden tabular-nums sm:inline-flex">
          Urutan #{category.sortOrder}
        </Badge>

        {canManageMenu ? (
          <>
            <button
              type="button"
              onClick={() => onMoveUp(index)}
              disabled={reorderDisabled || index === 0}
              aria-label={`Naikkan urutan ${category.name}`}
              className="hidden size-11 cursor-pointer items-center justify-center rounded-xl text-ink-secondary transition-colors hover:bg-surface-tonal hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-35 md:inline-flex"
            >
              <ArrowUp className="size-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => onMoveDown(index)}
              disabled={reorderDisabled || index === total - 1}
              aria-label={`Turunkan urutan ${category.name}`}
              className="hidden size-11 cursor-pointer items-center justify-center rounded-xl text-ink-secondary transition-colors hover:bg-surface-tonal hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-35 md:inline-flex"
            >
              <ArrowDown className="size-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => onEdit(category)}
              aria-label={`Ubah kategori ${category.name}`}
              className="inline-flex size-11 cursor-pointer items-center justify-center rounded-full bg-surface-subtle text-ink-secondary transition-colors hover:bg-active-pill hover:text-on-primary-container focus-visible:outline-2 focus-visible:outline-primary md:rounded-xl"
            >
              <Pencil className="size-4" aria-hidden="true" />
            </button>
          </>
        ) : null}
      </div>
    </div>
  );
}

export interface CategoriesWorkspaceProps {
  initialData: CategoriesAdminData;
  canManageMenu: boolean;
}

export function CategoriesWorkspace({
  initialData,
  canManageMenu,
}: CategoriesWorkspaceProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const { t, language } = useI18n();
  const isEn = language === "EN";
  const dndId = useId();

  const [categories, setCategories] = useState<CategoryAdminDto[]>(
    initialData.categories,
  );
  const [search, setSearch] = useState("");
  const [isReordering, setIsReordering] = useState(false);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState<"create" | "edit">("create");
  const [editingCategory, setEditingCategory] =
    useState<CategoryAdminDto | null>(null);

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

  const isFiltering = search.trim().length > 0;

  const filteredCategories = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter((cat) => cat.name.toLowerCase().includes(q));
  }, [categories, search]);

  const persistOrder = async (
    previous: CategoryAdminDto[],
    reordered: CategoryAdminDto[],
  ) => {
    const optimistic = reordered.map((cat, idx) => ({
      ...cat,
      sortOrder: idx + 1,
    }));
    setCategories(optimistic);
    setIsReordering(true);

    try {
      const res = await fetch("/api/categories/reorder", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderedIds: optimistic.map((cat) => cat.id),
        }),
      });
      const data = (await res.json().catch(() => null)) as
        CategoryAdminDto[] | { error?: string } | null;

      if (!res.ok || !Array.isArray(data)) {
        setCategories(previous);
        const msg =
          data && !Array.isArray(data)
            ? data.error
            : "Gagal menyimpan urutan kategori.";
        showToast(msg ?? "Gagal menyimpan urutan kategori.", "error");
        return;
      }

      setCategories(data);
      showToast("Urutan kategori berhasil diperbarui.", "success");
      router.refresh();
    } catch {
      setCategories(previous);
      showToast("Terjadi gangguan jaringan. Urutan dikembalikan.", "error");
    } finally {
      setIsReordering(false);
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    if (isFiltering || isReordering) return;
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = categories.findIndex((cat) => cat.id === active.id);
    const newIndex = categories.findIndex((cat) => cat.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;

    const previous = categories;
    const reordered = arrayMove(categories, oldIndex, newIndex);
    void persistOrder(previous, reordered);
  };

  const handleMove = (index: number, delta: -1 | 1) => {
    if (isFiltering || isReordering) return;
    const targetIndex = index + delta;
    if (targetIndex < 0 || targetIndex >= categories.length) return;
    const previous = categories;
    const reordered = arrayMove(categories, index, targetIndex);
    void persistOrder(previous, reordered);
  };

  const openCreateDrawer = () => {
    setDrawerMode("create");
    setEditingCategory(null);
    setDrawerOpen(true);
  };

  const openEditDrawer = (cat: CategoryAdminDto) => {
    setDrawerMode("edit");
    setEditingCategory(cat);
    setDrawerOpen(true);
  };

  const handleCategoriesReplaced = (updated: CategoryAdminDto[]) => {
    setCategories(updated);
    router.refresh();
  };

  const handleCategoryCreated = (created: CategoryAdminDto) => {
    setCategories((prev) => {
      const next = [...prev];
      const insertIdx = Math.max(
        0,
        Math.min(next.length, created.sortOrder - 1),
      );
      next.splice(insertIdx, 0, created);
      return next.map((cat, idx) => ({ ...cat, sortOrder: idx + 1 }));
    });
    router.refresh();
  };

  return (
    <>
      <MenuPageHeader
        subtitle={`${categories.length} ${isEn ? "categories configured" : "kategori terkonfigurasi"} • ${initialData.storeName}`}
        action={
          canManageMenu ? (
            <Button
              variant="primary"
              onClick={openCreateDrawer}
              className="rounded-full px-4 md:px-5"
            >
              <Plus className="size-4" aria-hidden="true" />
              <span className="md:hidden">{t("common.add")}</span>
              <span className="hidden md:inline">{t("menu.addCategory")}</span>
            </Button>
          ) : undefined
        }
      />

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 md:px-6 md:py-5">
        <div className="flex flex-col gap-2.5 md:flex-row md:flex-wrap md:items-center md:justify-between md:gap-3">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder={isEn ? "Search categories..." : "Cari kategori..."}
            className="w-full md:max-w-xs"
          />
          <p className="text-xs font-medium text-ink-secondary">
            {isFiltering ? (
              isEn ? (
                "Clear search to reorder"
              ) : (
                "Hapus pencarian untuk mengubah urutan"
              )
            ) : (
              <>
                <span className="md:hidden">
                  {isEn
                    ? "Drag handle on the left to reorder Register tabs"
                    : "Seret pegangan kiri untuk mengatur urutan tab di Kasir"}
                </span>
                <span className="hidden md:inline">
                  {isEn
                    ? "Drag or use arrows to reorder Register tabs"
                    : "Seret atau gunakan tombol panah untuk mengatur urutan di Kasir"}
                </span>
              </>
            )}
          </p>
        </div>

        <div className="mt-4 flex flex-col gap-3">
          {filteredCategories.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-border-subtle bg-surface px-6 py-16 text-center">
              <span className="flex size-14 items-center justify-center rounded-2xl bg-surface-tonal text-ink-muted">
                <Tags className="size-6" aria-hidden="true" />
              </span>
              <h2 className="mt-4 text-base font-semibold text-ink-primary">
                {categories.length === 0
                  ? isEn
                    ? "No categories yet"
                    : "Belum ada kategori"
                  : isEn
                    ? "No matching categories"
                    : "Kategori tidak ditemukan"}
              </h2>
              <p className="mt-1 max-w-sm text-sm text-ink-secondary">
                {categories.length === 0
                  ? isEn
                    ? "Add your first category to group menu items."
                    : "Tambahkan kategori pertama untuk mengelompokkan menu Anda."
                  : isEn
                    ? "Try a different search keyword."
                    : "Coba ubah kata kunci pencarian kategori."}
              </p>
              {categories.length === 0 ? (
                canManageMenu ? (
                  <Button
                    variant="primary"
                    onClick={openCreateDrawer}
                    className="mt-5 rounded-full"
                  >
                    <Plus className="size-4" aria-hidden="true" />
                    {t("menu.addCategory")}
                  </Button>
                ) : null
              ) : (
                <Button
                  variant="outlined"
                  onClick={() => setSearch("")}
                  className="mt-5 rounded-full"
                >
                  {t("common.resetFilter")}
                </Button>
              )}
            </div>
          ) : (
            <DndContext
              id={dndId}
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleDragEnd}
            >
              <SortableContext
                items={filteredCategories.map((c) => c.id)}
                strategy={verticalListSortingStrategy}
              >
                {filteredCategories.map((category, index) => (
                  <SortableCategoryRow
                    key={category.id}
                    category={category}
                    index={index}
                    total={filteredCategories.length}
                    isSelected={
                      drawerOpen &&
                      drawerMode === "edit" &&
                      editingCategory?.id === category.id
                    }
                    reorderDisabled={
                      !canManageMenu || isFiltering || isReordering
                    }
                    canManageMenu={canManageMenu}
                    onMoveUp={(idx) => handleMove(idx, -1)}
                    onMoveDown={(idx) => handleMove(idx, 1)}
                    onEdit={openEditDrawer}
                  />
                ))}
              </SortableContext>
            </DndContext>
          )}
        </div>
      </div>

      {canManageMenu ? (
        <EditCategoryDrawer
          open={drawerOpen}
          mode={drawerMode}
          category={editingCategory}
          totalCategories={categories.length}
          onClose={() => setDrawerOpen(false)}
          onCategoriesReplaced={handleCategoriesReplaced}
          onCategoryCreated={handleCategoryCreated}
        />
      ) : null}
    </>
  );
}

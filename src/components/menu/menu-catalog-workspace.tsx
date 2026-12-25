"use client";

import { Pencil, Plus, UtensilsCrossed } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { EditMenuDrawer } from "@/components/menu/edit-menu-drawer";
import { MenuPageHeader } from "@/components/menu/menu-page-header";
import { CategoryIcon } from "@/components/pos/category-icon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { SearchInput } from "@/components/ui/search-input";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/ui/toast";
import { cn, formatIdr } from "@/lib/format";
import { useI18n } from "@/lib/i18n/i18n-provider";
import type { MenuCatalogAdminData, MenuItemAdminDto } from "@/lib/menu/types";
import { getCategoryToneStyle } from "@/lib/pos/category-tone";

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

  const [items, setItems] = useState<MenuItemAdminDto[]>(initialData.items);
  const [search, setSearch] = useState("");
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>("ALL");
  const [pendingToggleIds, setPendingToggleIds] = useState<Set<string>>(
    () => new Set(),
  );

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState<"create" | "edit">("create");
  const [editingItem, setEditingItem] = useState<MenuItemAdminDto | null>(null);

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

  const sortItems = (list: MenuItemAdminDto[]) => {
    const catOrder = new Map(
      initialData.categories.map((c, idx) => [c.id, idx]),
    );
    return [...list].sort((a, b) => {
      const orderDiff =
        (catOrder.get(a.categoryId) ?? 999) -
        (catOrder.get(b.categoryId) ?? 999);
      if (orderDiff !== 0) return orderDiff;
      return a.name.localeCompare(b.name, "id");
    });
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
        (MenuItemAdminDto & { error?: string }) | null;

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
    setItems((prev) => prev.filter((row) => row.id !== deletedId));
    router.refresh();
  };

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

          <p className="hidden text-xs font-medium whitespace-nowrap text-ink-secondary tabular-nums md:block">
            {isEn
              ? `Showing ${filteredItems.length} of ${items.length} items`
              : `Menampilkan ${filteredItems.length} dari ${items.length} menu`}
          </p>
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
        ) : (
          <>
            {/* Mobile & Tablet Portrait Card List (<lg) */}
            <div className="mt-4 flex flex-col gap-2.5 lg:hidden">
              {filteredItems.map((item) => {
                const tone = getCategoryToneStyle(item.categoryColorTone);
                const isToggling = pendingToggleIds.has(item.id);
                const isSelectedForEdit =
                  drawerOpen &&
                  drawerMode === "edit" &&
                  editingItem?.id === item.id;

                return (
                  <article
                    key={item.id}
                    className={cn(
                      "flex items-center gap-3 rounded-2xl border bg-surface p-3.5 transition-opacity",
                      isSelectedForEdit
                        ? "border-2 border-primary"
                        : "border-border-subtle",
                      !item.isActive && "opacity-75",
                    )}
                  >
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
                          {item.isActive
                            ? t("common.active")
                            : t("common.inactive")}
                        </Badge>
                      </div>
                      <p className="mt-0.5 truncate text-xs font-medium text-ink-secondary tabular-nums">
                        <span
                          className={cn(
                            "font-bold",
                            item.isActive ? "text-primary" : "text-ink-primary",
                          )}
                        >
                          {formatIdr(item.priceIdr)}
                        </span>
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
                        onCheckedChange={(checked) =>
                          handleToggleActive(item, checked)
                        }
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
                          onClick={() => openEditDrawer(item)}
                          aria-label={
                            isEn ? `Edit ${item.name}` : `Ubah ${item.name}`
                          }
                          className="inline-flex size-11 cursor-pointer items-center justify-center rounded-full bg-surface-subtle text-ink-secondary transition-colors hover:bg-active-pill hover:text-on-primary-container focus-visible:outline-2 focus-visible:outline-primary"
                        >
                          <Pencil className="size-4" aria-hidden="true" />
                        </button>
                      ) : null}
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Desktop/Landscape Catalog Table (lg+) */}
            <div className="mt-4 hidden overflow-hidden rounded-2xl border border-border-subtle bg-surface lg:block">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[780px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-border-subtle bg-surface-subtle text-xs font-semibold text-ink-secondary">
                      <th className="px-5 py-3.5">{isEn ? "Item" : "Menu"}</th>
                      <th className="px-4 py-3.5">
                        {isEn ? "Category" : "Kategori"}
                      </th>
                      <th className="px-4 py-3.5">
                        {isEn ? "Price" : "Harga"}
                      </th>
                      <th className="px-4 py-3.5">{t("menu.tabVariants")}</th>
                      <th className="px-4 py-3.5">Status</th>
                      <th className="px-4 py-3.5 text-center">
                        {isEn ? "Active in Register" : "Aktif di Kasir"}
                      </th>
                      {canManageMenu ? (
                        <th className="px-5 py-3.5 text-right">
                          {t("common.edit")}
                        </th>
                      ) : null}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle">
                    {filteredItems.map((item) => {
                      const tone = getCategoryToneStyle(item.categoryColorTone);
                      const isToggling = pendingToggleIds.has(item.id);
                      const isSelectedForEdit =
                        drawerOpen &&
                        drawerMode === "edit" &&
                        editingItem?.id === item.id;

                      return (
                        <tr
                          key={item.id}
                          className={cn(
                            "transition-colors hover:bg-surface-subtle/70",
                            isSelectedForEdit && "bg-primary-container/20",
                          )}
                        >
                          <td className="px-5 py-3.5">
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
                                    (isEn
                                      ? "No description"
                                      : "Tanpa deskripsi")}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3.5 text-sm text-ink-secondary">
                            {item.categoryName}
                          </td>
                          <td
                            className={cn(
                              "px-4 py-3.5 text-sm font-bold whitespace-nowrap tabular-nums",
                              item.isActive
                                ? "text-primary"
                                : "text-ink-primary",
                            )}
                          >
                            {formatIdr(item.priceIdr)}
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
                            <Badge
                              variant={item.isActive ? "success" : "danger"}
                            >
                              {item.isActive
                                ? t("common.active")
                                : t("common.inactive")}
                            </Badge>
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex justify-center">
                              <Switch
                                checked={item.isActive}
                                onCheckedChange={(checked) =>
                                  handleToggleActive(item, checked)
                                }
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
                              <div className="flex justify-end">
                                <button
                                  type="button"
                                  onClick={() => openEditDrawer(item)}
                                  aria-label={
                                    isEn
                                      ? `Edit ${item.name}`
                                      : `Ubah ${item.name}`
                                  }
                                  className="inline-flex size-11 cursor-pointer items-center justify-center rounded-xl bg-surface-subtle text-ink-secondary transition-colors hover:bg-active-pill hover:text-on-primary-container focus-visible:outline-2 focus-visible:outline-primary"
                                >
                                  <Pencil
                                    className="size-4"
                                    aria-hidden="true"
                                  />
                                </button>
                              </div>
                            </td>
                          ) : null}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </>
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

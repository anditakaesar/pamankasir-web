"use client";

import { Layers, Pencil, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { EditVariantDrawer } from "@/components/menu/edit-variant-drawer";
import { MenuPageHeader } from "@/components/menu/menu-page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SearchInput } from "@/components/ui/search-input";
import { cn } from "@/lib/format";
import { useI18n } from "@/lib/i18n/i18n-provider";
import { getVariantRuleSummaryBadge } from "@/lib/menu/schemas";
import type { VariantGroupAdminDto, VariantsAdminData } from "@/lib/menu/types";
import {
  isGroupRequired,
  formatVariantOptionLabel,
} from "@/lib/pos/variant-rules";

export interface VariantsWorkspaceProps {
  initialData: VariantsAdminData;
  canManageMenu: boolean;
}

export function VariantsWorkspace({
  initialData,
  canManageMenu,
}: VariantsWorkspaceProps) {
  const router = useRouter();
  const { t, language } = useI18n();
  const isEn = language === "EN";

  const [groups, setGroups] = useState<VariantGroupAdminDto[]>(
    initialData.variantGroups,
  );
  const [search, setSearch] = useState("");

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState<"create" | "edit">("create");
  const [editingGroup, setEditingGroup] = useState<VariantGroupAdminDto | null>(
    null,
  );

  const filteredGroups = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return groups;
    return groups.filter(
      (vg) =>
        vg.name.toLowerCase().includes(q) ||
        vg.options.some((opt) => opt.name.toLowerCase().includes(q)),
    );
  }, [groups, search]);

  const openCreateDrawer = () => {
    setDrawerMode("create");
    setEditingGroup(null);
    setDrawerOpen(true);
  };

  const openEditDrawer = (group: VariantGroupAdminDto) => {
    setDrawerMode("edit");
    setEditingGroup(group);
    setDrawerOpen(true);
  };

  const handleSaved = (
    saved: VariantGroupAdminDto,
    mode: "create" | "edit",
  ) => {
    setGroups((prev) =>
      mode === "edit"
        ? prev.map((g) => (g.id === saved.id ? saved : g))
        : [...prev, saved],
    );
    router.refresh();
  };

  const handleDeleted = (deletedId: string) => {
    setGroups((prev) => prev.filter((g) => g.id !== deletedId));
    router.refresh();
  };

  return (
    <>
      <MenuPageHeader
        subtitle={`${groups.length} ${isEn ? "variant groups configured" : "grup varian terkonfigurasi"} • ${initialData.storeName}`}
        action={
          canManageMenu ? (
            <Button
              variant="primary"
              onClick={openCreateDrawer}
              className="rounded-full px-4 md:px-5"
            >
              <Plus className="size-4" aria-hidden="true" />
              <span className="md:hidden">{t("common.add")}</span>
              <span className="hidden md:inline">{t("menu.addVariant")}</span>
            </Button>
          ) : undefined
        }
      />

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 md:px-6 md:py-5">
        <div className="flex flex-col gap-2.5 md:flex-row md:flex-wrap md:items-center md:justify-between md:gap-3">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder={
              isEn ? "Search variant groups..." : "Cari grup varian..."
            }
            className="w-full md:max-w-xs"
          />
          <p className="hidden text-xs font-medium text-ink-secondary tabular-nums md:block">
            {isEn
              ? `Showing ${filteredGroups.length} of ${groups.length} variant groups`
              : `Menampilkan ${filteredGroups.length} dari ${groups.length} grup varian`}
          </p>
        </div>

        <div className="mt-4 flex flex-col gap-3">
          {filteredGroups.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-border-subtle bg-surface px-6 py-16 text-center">
              <span className="flex size-14 items-center justify-center rounded-2xl bg-surface-tonal text-ink-muted">
                <Layers className="size-6" aria-hidden="true" />
              </span>
              <h2 className="mt-4 text-base font-semibold text-ink-primary">
                {groups.length === 0
                  ? isEn
                    ? "No variant groups yet"
                    : "Belum ada grup varian"
                  : isEn
                    ? "No matching variant groups"
                    : "Grup varian tidak ditemukan"}
              </h2>
              <p className="mt-1 max-w-sm text-sm text-ink-secondary">
                {groups.length === 0
                  ? isEn
                    ? "Add variant groups like Cup Size, Milk Choice, or Sugar Level."
                    : "Tambahkan grup varian seperti Ukuran Gelas, Pilihan Susu, atau Tingkat Gula."
                  : isEn
                    ? "Try a different search keyword."
                    : "Coba ubah kata kunci pencarian varian."}
              </p>
              {groups.length === 0 ? (
                canManageMenu ? (
                  <Button
                    variant="primary"
                    onClick={openCreateDrawer}
                    className="mt-5 rounded-full"
                  >
                    <Plus className="size-4" aria-hidden="true" />
                    {t("menu.addVariant")}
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
            filteredGroups.map((group) => {
              const isSelected =
                drawerOpen &&
                drawerMode === "edit" &&
                editingGroup?.id === group.id;
              const required = isGroupRequired(group);

              return (
                <article
                  key={group.id}
                  className={cn(
                    "flex items-start justify-between gap-3 rounded-2xl border bg-surface px-4 py-3.5 transition-colors md:gap-4 md:px-5 md:py-4",
                    isSelected
                      ? "border-2 border-primary"
                      : "border-border-subtle hover:border-border-strong",
                  )}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="text-base font-semibold text-ink-primary">
                        {group.name}
                      </h2>
                      <Badge
                        variant={required ? "primary" : "neutral"}
                        className="tabular-nums"
                      >
                        {getVariantRuleSummaryBadge(group)}
                      </Badge>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2">
                      {group.options.map((opt) => (
                        <span
                          key={opt.id}
                          className="inline-flex items-center rounded-lg border border-border-subtle bg-surface-subtle px-3 py-1.5 text-xs font-semibold text-ink-primary tabular-nums"
                        >
                          {formatVariantOptionLabel(opt)}
                        </span>
                      ))}
                    </div>
                  </div>

                  {canManageMenu ? (
                    <button
                      type="button"
                      onClick={() => openEditDrawer(group)}
                      aria-label={`Ubah grup varian ${group.name}`}
                      className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-surface-subtle text-ink-secondary transition-colors hover:bg-active-pill hover:text-on-primary-container focus-visible:outline-2 focus-visible:outline-primary md:rounded-xl"
                    >
                      <Pencil className="size-4" aria-hidden="true" />
                    </button>
                  ) : null}
                </article>
              );
            })
          )}
        </div>
      </div>

      {canManageMenu ? (
        <EditVariantDrawer
          open={drawerOpen}
          mode={drawerMode}
          group={editingGroup}
          onClose={() => setDrawerOpen(false)}
          onSaved={handleSaved}
          onDeleted={handleDeleted}
        />
      ) : null}
    </>
  );
}

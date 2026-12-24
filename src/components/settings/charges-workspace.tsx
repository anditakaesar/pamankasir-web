"use client";

import { Package, Pencil, Percent, Plus, Truck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { MobileTopBar } from "@/components/layout/mobile-top-bar";
import { EditChargeDrawer } from "@/components/settings/edit-charge-drawer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SearchInput } from "@/components/ui/search-input";
import { cn } from "@/lib/format";
import { useI18n } from "@/lib/i18n/i18n-provider";
import type { PosChargePricingType } from "@/lib/pos/types";
import { formatChargeAdminSubtitle } from "@/lib/settings/schemas";
import type {
  AdditionalChargeAdminDto,
  ChargesAdminData,
} from "@/lib/settings/types";

function ChargeTypeIcon({
  pricingType,
}: {
  pricingType: PosChargePricingType;
}) {
  switch (pricingType) {
    case "PERCENTAGE":
      return (
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-active-pill text-primary">
          <Percent className="size-5" aria-hidden="true" />
        </span>
      );
    case "FIXED":
      return (
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-cat-bakery-bg text-cat-bakery-fg">
          <Package className="size-5" aria-hidden="true" />
        </span>
      );
    case "OPEN":
      return (
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-surface-tonal text-ink-secondary">
          <Truck className="size-5" aria-hidden="true" />
        </span>
      );
  }
}

export interface ChargesWorkspaceProps {
  initialData: ChargesAdminData;
}

export function ChargesWorkspace({ initialData }: ChargesWorkspaceProps) {
  const router = useRouter();
  const { t, language } = useI18n();

  const [charges, setCharges] = useState<AdditionalChargeAdminDto[]>(
    initialData.charges,
  );
  const [search, setSearch] = useState("");

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState<"create" | "edit">("create");
  const [editingCharge, setEditingCharge] =
    useState<AdditionalChargeAdminDto | null>(null);

  const filteredCharges = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return charges;
    return charges.filter(
      (chg) =>
        chg.name.toLowerCase().includes(q) ||
        formatChargeAdminSubtitle(chg, language).toLowerCase().includes(q),
    );
  }, [charges, search, language]);

  const openCreateDrawer = () => {
    setDrawerMode("create");
    setEditingCharge(null);
    setDrawerOpen(true);
  };

  const openEditDrawer = (charge: AdditionalChargeAdminDto) => {
    setDrawerMode("edit");
    setEditingCharge(charge);
    setDrawerOpen(true);
  };

  const handleSaved = (
    saved: AdditionalChargeAdminDto,
    mode: "create" | "edit",
  ) => {
    setCharges((prev) =>
      mode === "edit"
        ? prev.map((row) => (row.id === saved.id ? saved : row))
        : [...prev, saved],
    );
    router.refresh();
  };

  const handleDeleted = (deletedId: string) => {
    setCharges((prev) => prev.filter((row) => row.id !== deletedId));
    router.refresh();
  };

  return (
    <div className="flex h-full flex-col md:block md:h-auto">
      <MobileTopBar
        title={t("charges.title")}
        backHref="/pengaturan"
        backLabel={t("common.backToSettings")}
        actions={
          <Button
            variant="primary"
            onClick={openCreateDrawer}
            className="min-h-10 rounded-full px-3.5 text-xs"
          >
            <Plus className="size-4" aria-hidden="true" />
            {t("common.add")}
          </Button>
        }
      />

      <section className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-4 md:max-w-4xl md:gap-5 md:overflow-visible md:p-0">
        <header className="hidden flex-wrap items-center justify-between gap-4 md:flex">
          <div className="min-w-0">
            <h2 className="text-2xl font-bold tracking-tight text-ink-primary">
              {t("charges.title")}
            </h2>
            <p className="mt-1 text-sm text-ink-secondary">
              {t("settings.chargesSubtitle", { count: charges.length })} •{" "}
              {t("charges.subtitle")}
            </p>
          </div>

          <Button
            variant="primary"
            onClick={openCreateDrawer}
            className="rounded-full px-5"
          >
            <Plus className="size-4" aria-hidden="true" />
            {t("charges.add")}
          </Button>
        </header>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder={
              language === "EN"
                ? "Search additional charges..."
                : "Cari biaya tambahan..."
            }
            className="w-full md:max-w-xs"
          />
          <p className="hidden text-xs font-medium text-ink-secondary tabular-nums md:block">
            {language === "EN"
              ? `Showing ${filteredCharges.length} of ${charges.length} rules`
              : `Menampilkan ${filteredCharges.length} dari ${charges.length} aturan`}
          </p>
        </div>

        {/* Charge Rule Cards (no per-card delete button; delete lives in drawer) */}
        <div className="flex flex-col gap-3">
          {filteredCharges.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-border-subtle bg-surface px-6 py-14 text-center">
              <span className="flex size-14 items-center justify-center rounded-2xl bg-surface-tonal text-ink-muted">
                <Percent className="size-6" aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-base font-semibold text-ink-primary">
                {charges.length === 0
                  ? t("charges.emptyTitle")
                  : language === "EN"
                    ? "No matching charges"
                    : "Biaya tambahan tidak ditemukan"}
              </h3>
              <p className="mt-1 max-w-sm text-sm text-ink-secondary">
                {charges.length === 0
                  ? t("charges.emptyDesc")
                  : language === "EN"
                    ? "Try a different search query."
                    : "Coba ubah kata kunci pencarian."}
              </p>
              {charges.length === 0 ? (
                <Button
                  variant="primary"
                  onClick={openCreateDrawer}
                  className="mt-5 rounded-full"
                >
                  <Plus className="size-4" aria-hidden="true" />
                  {t("charges.add")}
                </Button>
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
            filteredCharges.map((charge) => {
              const isSelected =
                drawerOpen &&
                drawerMode === "edit" &&
                editingCharge?.id === charge.id;

              return (
                <article
                  key={charge.id}
                  className={cn(
                    "flex items-center gap-3 rounded-2xl border bg-surface px-4 py-3.5 transition-colors md:gap-4 md:px-5 md:py-4",
                    isSelected
                      ? "border-2 border-primary"
                      : "border-border-subtle hover:border-border-strong",
                  )}
                >
                  <ChargeTypeIcon pricingType={charge.pricingType} />

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 md:gap-2">
                      <h3 className="truncate text-sm font-semibold text-ink-primary">
                        {charge.name}
                      </h3>
                      {!charge.isActive ? (
                        <Badge variant="danger">{t("common.inactive")}</Badge>
                      ) : (
                        <Badge
                          variant={charge.autoApply ? "primary" : "neutral"}
                          className="md:hidden"
                        >
                          {charge.autoApply
                            ? t("common.auto")
                            : t("common.optional")}
                        </Badge>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-xs text-ink-secondary tabular-nums">
                      {formatChargeAdminSubtitle(charge, language)}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => openEditDrawer(charge)}
                    aria-label={`${t("common.edit")} ${charge.name}`}
                    className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-surface-subtle text-ink-secondary transition-colors hover:bg-active-pill hover:text-on-primary-container focus-visible:outline-2 focus-visible:outline-primary md:rounded-xl"
                  >
                    <Pencil className="size-4" aria-hidden="true" />
                  </button>
                </article>
              );
            })
          )}
        </div>

        <EditChargeDrawer
          open={drawerOpen}
          mode={drawerMode}
          charge={editingCharge}
          onClose={() => setDrawerOpen(false)}
          onSaved={handleSaved}
          onDeleted={handleDeleted}
        />
      </section>
    </div>
  );
}

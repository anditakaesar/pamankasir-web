"use client";

import { Info, Loader2, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { SlideOverDrawer } from "@/components/ui/slide-over-drawer";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/lib/i18n/i18n-provider";
import { formatIntegerInput } from "@/lib/menu/schemas";
import type { PosChargePricingType } from "@/lib/pos/types";
import {
  getChargeTypeLabel,
  normalizeChargeRules,
  upsertChargeSchema,
} from "@/lib/settings/schemas";
import type { AdditionalChargeAdminDto } from "@/lib/settings/types";

export interface EditChargeDrawerProps {
  open: boolean;
  mode: "create" | "edit";
  charge: AdditionalChargeAdminDto | null;
  onClose: () => void;
  onSaved: (saved: AdditionalChargeAdminDto, mode: "create" | "edit") => void;
  onDeleted: (deletedId: string) => void;
}

export function EditChargeDrawer(props: EditChargeDrawerProps) {
  if (!props.open) return null;
  const formKey =
    props.mode === "edit" && props.charge
      ? `edit-${props.charge.id}-${props.charge.pricingType}-${props.charge.value}-${props.charge.isActive}`
      : "create";
  return <EditChargeDrawerContent key={formKey} {...props} />;
}

function EditChargeDrawerContent({
  open,
  mode,
  charge,
  onClose,
  onSaved,
  onDeleted,
}: EditChargeDrawerProps) {
  const { showToast } = useToast();
  const { t, language } = useI18n();
  const isEn = language === "EN";
  const isEdit = mode === "edit" && charge !== null;

  const [name, setName] = useState(isEdit ? charge.name : "");
  const [pricingType, setPricingType] = useState<PosChargePricingType>(
    isEdit ? charge.pricingType : "PERCENTAGE",
  );
  const [value, setValue] = useState(isEdit ? charge.value : 0);
  const [autoApply, setAutoApply] = useState(isEdit ? charge.autoApply : false);
  const [isActive, setIsActive] = useState(isEdit ? charge.isActive : true);

  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const isOpenPricing = pricingType === "OPEN";
  const isDeleteBlocked = (charge?.orderChargeCount ?? 0) > 0;

  const formattedFixedValue = useMemo(() => {
    if (value === 0) return "";
    return new Intl.NumberFormat("id-ID").format(value);
  }, [value]);

  const handlePricingTypeChange = (nextType: PosChargePricingType) => {
    setPricingType(nextType);
    setFormError(null);
    if (nextType === "OPEN") {
      setValue(0);
      setAutoApply(false);
    } else if (nextType === "PERCENTAGE" && value > 100) {
      setValue(100);
    }
  };

  const handleSave = async () => {
    setFormError(null);
    const normalized = normalizeChargeRules({
      pricingType,
      value,
      autoApply,
    });

    const parsed = upsertChargeSchema.safeParse({
      name,
      pricingType,
      value: normalized.value,
      autoApply: normalized.autoApply,
      isActive,
    });

    if (!parsed.success) {
      setFormError(
        parsed.error.issues[0]?.message ?? "Data biaya tambahan tidak valid.",
      );
      return;
    }

    setIsSaving(true);
    try {
      const url = isEdit ? `/api/charges/${charge.id}` : "/api/charges";
      const method = isEdit ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });

      const data = (await res.json().catch(() => null)) as
        (AdditionalChargeAdminDto & { error?: string }) | null;

      if (!res.ok || !data || data.error) {
        setFormError(data?.error ?? "Gagal menyimpan biaya tambahan.");
        return;
      }

      onSaved(data, mode);
      showToast(
        isEdit
          ? `Biaya "${data.name}" berhasil diperbarui.`
          : `Biaya "${data.name}" berhasil ditambahkan.`,
        "success",
      );
      onClose();
    } catch {
      setFormError("Terjadi gangguan jaringan. Coba lagi.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeactivateInstead = async () => {
    if (!charge) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/charges/${charge.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: false }),
      });
      const data = (await res.json().catch(() => null)) as
        (AdditionalChargeAdminDto & { error?: string }) | null;

      if (!res.ok || !data || data.error) {
        showToast(data?.error ?? "Gagal menonaktifkan biaya.", "error");
        return;
      }

      onSaved(data, "edit");
      showToast(`Biaya "${data.name}" dinonaktifkan dari Kasir.`, "success");
      setDeleteModalOpen(false);
      onClose();
    } catch {
      showToast("Terjadi gangguan jaringan. Coba lagi.", "error");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!charge) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/charges/${charge.id}`, {
        method: "DELETE",
      });
      const data = (await res.json().catch(() => null)) as {
        deletedId?: string;
        error?: string;
      } | null;

      if (!res.ok) {
        showToast(data?.error ?? "Gagal menghapus biaya tambahan.", "error");
        setDeleteModalOpen(false);
        return;
      }

      onDeleted(charge.id);
      showToast(`Biaya "${charge.name}" berhasil dihapus.`, "success");
      setDeleteModalOpen(false);
      onClose();
    } catch {
      showToast("Terjadi gangguan jaringan. Coba lagi.", "error");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <>
      <SlideOverDrawer
        open={open}
        onClose={isSaving ? () => {} : onClose}
        title={isEdit ? t("charges.edit") : t("charges.add")}
        description={
          isEdit
            ? `${charge.name} • ${getChargeTypeLabel(pricingType, language)}`
            : isEn
              ? "Add tax, service fee, packaging, or delivery fee."
              : "Tambahkan pajak, biaya layanan, kemasan, atau ongkir."
        }
        width="lg"
        mobileVariant="fullscreen"
        headerActions={
          isEdit ? (
            <button
              type="button"
              onClick={() => setDeleteModalOpen(true)}
              aria-label={`Hapus biaya ${charge.name}`}
              disabled={isSaving}
              className="inline-flex size-11 cursor-pointer items-center justify-center rounded-xl bg-danger-bg text-danger transition-colors hover:bg-danger hover:text-white focus-visible:outline-2 focus-visible:outline-danger disabled:opacity-50"
            >
              <Trash2 className="size-5" aria-hidden="true" />
            </button>
          ) : undefined
        }
        footer={
          <>
            <Button
              variant="outlined"
              onClick={onClose}
              disabled={isSaving}
              className="rounded-full px-6"
            >
              {t("common.cancel")}
            </Button>
            <Button
              variant="primary"
              onClick={handleSave}
              disabled={isSaving}
              className="flex-1 rounded-full"
            >
              {isSaving ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  {t("common.saving")}
                </>
              ) : (
                t("charges.save")
              )}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-5">
          <Input
            id="charge-name"
            label={isEn ? "Charge Name" : "Nama Biaya"}
            placeholder={
              isEn
                ? "e.g., Tax (PB1), Packaging, Delivery"
                : "Contoh: Pajak (PB1), Biaya Kemasan, Ongkir"
            }
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={80}
            disabled={isSaving}
          />

          {/* Tipe Harga (matching FigCraft 12) */}
          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium text-ink-primary">
              {isEn ? "Pricing Type" : "Tipe Harga"}
            </span>
            <div className="grid grid-cols-2 gap-2.5">
              <Chip
                selected={pricingType === "PERCENTAGE"}
                onClick={() => handlePricingTypeChange("PERCENTAGE")}
                disabled={isSaving}
                className="w-full justify-center rounded-xl"
              >
                {t("charges.typePercentage")} (%)
              </Chip>
              <Chip
                selected={pricingType === "FIXED"}
                onClick={() => handlePricingTypeChange("FIXED")}
                disabled={isSaving}
                className="w-full justify-center rounded-xl"
              >
                {t("charges.typeFixed")} (Rp)
              </Chip>
              <Chip
                selected={pricingType === "OPEN"}
                onClick={() => handlePricingTypeChange("OPEN")}
                disabled={isSaving}
                className="col-span-2 w-full justify-center rounded-xl"
              >
                {t("charges.typeOpen")} (Rp)
              </Chip>
            </div>
          </div>

          {/* Dynamic Value Input */}
          {pricingType === "PERCENTAGE" ? (
            <Input
              id="charge-value-pct"
              label={
                language === "EN"
                  ? "Percentage (% of subtotal after discount)"
                  : "Persentase (% dari subtotal setelah diskon)"
              }
              prefix="%"
              inputMode="numeric"
              placeholder="0"
              value={value === 0 ? "" : String(value)}
              onChange={(e) => setValue(formatIntegerInput(e.target.value))}
              hint="Rentang 0 sampai 100. Dihitung setelah diskon."
              className="font-semibold tabular-nums"
              disabled={isSaving}
            />
          ) : pricingType === "FIXED" ? (
            <Input
              id="charge-value-fixed"
              label="Nominal Tetap"
              prefix="Rp"
              inputMode="numeric"
              placeholder="0"
              value={formattedFixedValue}
              onChange={(e) => setValue(formatIntegerInput(e.target.value))}
              hint="Nominal rupiah tetap per pesanan."
              className="font-semibold tabular-nums"
              disabled={isSaving}
            />
          ) : (
            <div className="flex items-start gap-3 rounded-xl border border-primary/15 bg-primary-container/35 px-4 py-3 text-sm text-primary">
              <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <p className="leading-relaxed">
                Nominal diisi langsung oleh kasir pada tiap pesanan (misalnya
                Ongkir). Aturan ini tidak bisa diterapkan otomatis.
              </p>
            </div>
          )}

          {/* Dual Switch Cards */}
          <div className="flex flex-col gap-3">
            <div
              className={`flex items-center justify-between gap-4 rounded-2xl border border-border-subtle bg-surface px-4 py-3 ${isOpenPricing ? "opacity-60" : ""}`}
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold text-ink-primary">
                  {isEn ? "Auto Apply" : "Terapkan Otomatis"}
                </p>
                <p className="mt-0.5 text-xs text-ink-secondary">
                  {isOpenPricing
                    ? isEn
                      ? "Automatically disabled for Open Amount"
                      : "Nonaktif otomatis untuk tipe Nominal Bebas"
                    : isEn
                      ? "Include automatically on every new order"
                      : "Sertakan otomatis pada setiap pesanan baru"}
                </p>
              </div>
              <Switch
                checked={isOpenPricing ? false : autoApply}
                onCheckedChange={setAutoApply}
                disabled={isSaving || isOpenPricing}
                aria-label={isEn ? "Auto Apply" : "Terapkan Otomatis"}
              />
            </div>

            <div className="flex items-center justify-between gap-4 rounded-2xl border border-border-subtle bg-surface px-4 py-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-ink-primary">
                  {t("common.active")}
                </p>
                <p className="mt-0.5 text-xs text-ink-secondary">
                  {isEn
                    ? "Available to select in the order summary"
                    : "Tersedia untuk dipilih di ringkasan pesanan"}
                </p>
              </div>
              <Switch
                checked={isActive}
                onCheckedChange={setIsActive}
                disabled={isSaving}
                aria-label={t("common.active")}
              />
            </div>
          </div>

          {formError ? (
            <div
              role="alert"
              className="rounded-xl border border-danger/25 bg-danger-bg px-4 py-3 text-sm font-medium text-danger"
            >
              {formError}
            </div>
          ) : null}
        </div>
      </SlideOverDrawer>

      {/* Delete Confirmation / Blocked Modal */}
      <Modal
        open={deleteModalOpen}
        onClose={isDeleting ? () => {} : () => setDeleteModalOpen(false)}
        mobileSheet
        title={isDeleteBlocked ? "Biaya Tidak Bisa Dihapus" : "Hapus Biaya?"}
        description={charge ? `Biaya "${charge.name}"` : undefined}
        footer={
          isDeleteBlocked ? (
            <>
              <Button
                variant="outlined"
                onClick={() => setDeleteModalOpen(false)}
                disabled={isDeleting}
              >
                Tutup
              </Button>
              {charge?.isActive ? (
                <Button
                  variant="primary"
                  onClick={handleDeactivateInstead}
                  disabled={isDeleting}
                >
                  {isDeleting ? (
                    <>
                      <Loader2
                        className="size-4 animate-spin"
                        aria-hidden="true"
                      />
                      Menyimpan...
                    </>
                  ) : (
                    "Nonaktifkan Saja"
                  )}
                </Button>
              ) : null}
            </>
          ) : (
            <>
              <Button
                variant="outlined"
                onClick={() => setDeleteModalOpen(false)}
                disabled={isDeleting}
              >
                Batal
              </Button>
              <Button
                variant="destructive"
                onClick={handleConfirmDelete}
                disabled={isDeleting}
              >
                {isDeleting ? (
                  <>
                    <Loader2
                      className="size-4 animate-spin"
                      aria-hidden="true"
                    />
                    Menghapus...
                  </>
                ) : (
                  "Hapus Biaya"
                )}
              </Button>
            </>
          )
        }
      >
        {isDeleteBlocked && charge ? (
          <p className="text-sm leading-relaxed text-ink-secondary">
            Biaya tambahan ini sudah tercatat pada{" "}
            <span className="font-semibold text-ink-primary">
              {charge.orderChargeCount} transaksi lama
            </span>
            . Demi keutuhan data, aturan ini tidak dapat dihapus — Anda dapat{" "}
            <span className="font-semibold text-ink-primary">
              menonaktifkannya
            </span>{" "}
            agar tidak lagi muncul di layar Kasir.
          </p>
        ) : (
          <p className="text-sm leading-relaxed text-ink-secondary">
            Aturan biaya ini akan dihapus permanen dari pengaturan toko.
            Tindakan ini tidak dapat dibatalkan.
          </p>
        )}
      </Modal>
    </>
  );
}

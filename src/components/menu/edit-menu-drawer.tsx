"use client";

import { ImagePlus, Loader2, Trash2, Upload } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { SlideOverDrawer } from "@/components/ui/slide-over-drawer";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/format";
import { useI18n } from "@/lib/i18n/i18n-provider";
import {
  createMenuItemSchema,
  formatIntegerInput,
  updateMenuItemSchema,
} from "@/lib/menu/schemas";
import type {
  MenuCategoryRefDto,
  MenuItemAdminDto,
  MenuVariantGroupRefDto,
} from "@/lib/menu/types";
import type { PosPricingMode, PosWeightUnit } from "@/lib/pos/types";
import {
  formatMenuPrice,
  getWeightUnitLabel,
  getWeightUnitSuffix,
} from "@/lib/pos/weight";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_MENU_IMAGE_BYTES,
} from "@/lib/storage/types";

const ALLOWED_MIME_SET = new Set<string>(ALLOWED_IMAGE_MIME_TYPES);

export interface EditMenuDrawerProps {
  open: boolean;
  mode: "create" | "edit";
  item: MenuItemAdminDto | null;
  categories: MenuCategoryRefDto[];
  variantGroups: MenuVariantGroupRefDto[];
  onClose: () => void;
  onSaved: (saved: MenuItemAdminDto, mode: "create" | "edit") => void;
  onDeleted: (deletedId: string) => void;
}

export function EditMenuDrawer(props: EditMenuDrawerProps) {
  if (!props.open) return null;
  const formKey =
    props.mode === "edit" && props.item
      ? `edit-${props.item.id}-${props.item.updatedAt}`
      : "create";
  return <EditMenuDrawerContent key={formKey} {...props} />;
}

function EditMenuDrawerContent({
  open,
  mode,
  item,
  categories,
  variantGroups,
  onClose,
  onSaved,
  onDeleted,
}: EditMenuDrawerProps) {
  const { showToast } = useToast();
  const { t, language } = useI18n();
  const isEn = language === "EN";
  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewUrlRef = useRef<string | null>(null);

  const isEdit = mode === "edit" && item !== null;

  const [name, setName] = useState(isEdit ? item.name : "");
  const [description, setDescription] = useState(
    isEdit ? item.description : "",
  );
  const [priceIdr, setPriceIdr] = useState(isEdit ? item.priceIdr : 0);
  const [pricingMode, setPricingMode] = useState<PosPricingMode>(
    isEdit ? item.pricingMode : "UNIT",
  );
  const [weightUnit, setWeightUnit] = useState<PosWeightUnit>(
    isEdit && item.weightUnit ? item.weightUnit : "KG",
  );
  const [categoryId, setCategoryId] = useState(
    isEdit ? item.categoryId : (categories[0]?.id ?? ""),
  );
  const [selectedVariantGroupIds, setSelectedVariantGroupIds] = useState<
    string[]
  >(isEdit ? item.variantGroupIds : []);
  const [isActive, setIsActive] = useState(isEdit ? item.isActive : true);

  const [existingImageUrl, setExistingImageUrl] = useState<string | null>(
    isEdit ? item.imageUrl : null,
  );
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const [imageError, setImageError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Revoke any active object URL on unmount
  useEffect(() => {
    return () => {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = null;
      }
    };
  }, []);

  const replacePreviewObjectUrl = (nextUrl: string | null) => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
    }
    previewUrlRef.current = nextUrl;
    setPreviewUrl(nextUrl);
  };

  const displayedImageUrl = previewUrl ?? existingImageUrl;

  const formattedPriceValue = useMemo(() => {
    if (priceIdr === 0) return "";
    return new Intl.NumberFormat("id-ID").format(priceIdr);
  }, [priceIdr]);

  const handleSelectFile = (file: File | undefined) => {
    if (!file) return;
    setImageError(null);

    if (!ALLOWED_MIME_SET.has(file.type.toLowerCase())) {
      setImageError("Format gambar harus JPG, PNG, atau WebP.");
      return;
    }

    if (file.size > MAX_MENU_IMAGE_BYTES) {
      setImageError("Ukuran gambar melebihi batas maksimal 5MB.");
      return;
    }

    setPendingFile(file);
    replacePreviewObjectUrl(URL.createObjectURL(file));
  };

  const handleRemoveImage = () => {
    setPendingFile(null);
    setExistingImageUrl(null);
    replacePreviewObjectUrl(null);
    setImageError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    handleSelectFile(file);
  };

  const toggleVariantGroup = (vgId: string) => {
    setSelectedVariantGroupIds((prev) =>
      prev.includes(vgId) ? prev.filter((id) => id !== vgId) : [...prev, vgId],
    );
  };

  const handleSave = async () => {
    setFormError(null);

    const trimmedName = name.trim();
    const basePayload = {
      name: trimmedName,
      description: description.trim(),
      priceIdr,
      pricingMode,
      weightUnit: pricingMode === "WEIGHT" ? weightUnit : null,
      categoryId,
      variantGroupIds: selectedVariantGroupIds,
      isActive,
    };
    const schema = isEdit ? updateMenuItemSchema : createMenuItemSchema;
    const precheck = schema.safeParse(basePayload);
    if (!precheck.success) {
      setFormError(
        precheck.error.issues[0]?.message ?? "Data menu tidak valid.",
      );
      return;
    }

    setIsSaving(true);
    try {
      let resolvedImageUrl: string | null = existingImageUrl;

      if (pendingFile) {
        const formData = new FormData();
        formData.append("file", pendingFile);

        const uploadRes = await fetch("/api/uploads/menu-image", {
          method: "POST",
          body: formData,
        });
        const uploadPayload = (await uploadRes.json().catch(() => null)) as {
          url?: string;
          error?: string;
        } | null;

        if (!uploadRes.ok || !uploadPayload?.url) {
          setImageError(
            uploadPayload?.error ?? "Gagal mengunggah foto produk.",
          );
          setIsSaving(false);
          return;
        }
        resolvedImageUrl = uploadPayload.url;
        // Persist uploaded URL immediately so retrying a failed save won't upload orphan duplicates
        setExistingImageUrl(uploadPayload.url);
        setPendingFile(null);
      }

      const payload = {
        ...basePayload,
        imageUrl: resolvedImageUrl,
      };

      const url = isEdit ? `/api/menu-items/${item.id}` : "/api/menu-items";
      const method = isEdit ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => null)) as
        (MenuItemAdminDto & { error?: string }) | null;

      if (!res.ok || !data || data.error) {
        setFormError(data?.error ?? "Gagal menyimpan data menu.");
        return;
      }

      onSaved(data, mode);
      showToast(
        isEdit
          ? `Menu "${data.name}" berhasil diperbarui.`
          : `Menu "${data.name}" berhasil ditambahkan.`,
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
    if (!item) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/menu-items/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: false }),
      });
      const data = (await res.json().catch(() => null)) as
        (MenuItemAdminDto & { error?: string }) | null;

      if (!res.ok || !data || data.error) {
        showToast(data?.error ?? "Gagal menonaktifkan menu.", "error");
        return;
      }

      onSaved(data, "edit");
      showToast(`Menu "${data.name}" dinonaktifkan dari Kasir.`, "success");
      setDeleteModalOpen(false);
      onClose();
    } catch {
      showToast("Terjadi gangguan jaringan. Coba lagi.", "error");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!item) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/menu-items/${item.id}`, {
        method: "DELETE",
      });
      const data = (await res.json().catch(() => null)) as {
        deletedId?: string;
        error?: string;
      } | null;

      if (!res.ok) {
        showToast(data?.error ?? "Gagal menghapus menu.", "error");
        return;
      }

      onDeleted(item.id);
      showToast(`Menu "${item.name}" berhasil dihapus.`, "success");
      setDeleteModalOpen(false);
      onClose();
    } catch {
      showToast("Terjadi gangguan jaringan. Coba lagi.", "error");
    } finally {
      setIsDeleting(false);
    }
  };

  const selectedCategoryName = categories.find(
    (c) => c.id === categoryId,
  )?.name;

  return (
    <>
      <SlideOverDrawer
        open={open}
        onClose={isSaving ? () => {} : onClose}
        title={isEdit ? t("menu.editItem") : t("menu.addItem")}
        description={
          isEdit
            ? `${item.name} • ${selectedCategoryName ?? item.categoryName}`
            : isEn
              ? "Add a new item to show on the Register screen."
              : "Tambahkan menu baru untuk ditampilkan di layar Kasir."
        }
        width="lg"
        mobileVariant="fullscreen"
        headerActions={
          isEdit ? (
            <button
              type="button"
              onClick={() => setDeleteModalOpen(true)}
              aria-label={`Hapus ${item.name}`}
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
              disabled={isSaving || categories.length === 0}
              className="flex-1 rounded-full"
            >
              {isSaving ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  {t("common.saving")}
                </>
              ) : (
                t("menu.saveItem")
              )}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-5">
          {/* Product Photo Dropzone */}
          <div className="flex flex-col gap-1.5">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => handleSelectFile(e.target.files?.[0])}
            />

            {displayedImageUrl ? (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className={cn(
                  "flex min-h-28 items-center gap-4 rounded-2xl border border-dashed p-3 transition-colors",
                  isDragging
                    ? "border-primary bg-primary-container/40"
                    : "border-border-strong bg-surface-subtle",
                )}
              >
                <div className="size-[88px] shrink-0 overflow-hidden rounded-xl border border-border-subtle bg-surface">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={displayedImageUrl}
                    alt={name || "Pratinjau foto produk"}
                    className="size-full object-cover"
                  />
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <p className="truncate text-sm font-medium text-ink-primary">
                    {pendingFile ? pendingFile.name : "Foto produk aktif"}
                  </p>
                  <p className="text-xs text-ink-muted">
                    {pendingFile
                      ? "Akan diunggah dan diubah ke 512×512 WebP saat disimpan."
                      : "Format 512×512 WebP"}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="outlined"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isSaving}
                      className="min-h-11 rounded-full px-3 text-xs"
                    >
                      <Upload className="size-3.5" aria-hidden="true" />
                      Ubah
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={handleRemoveImage}
                      disabled={isSaving}
                      className="min-h-11 rounded-full px-3 text-xs text-danger hover:bg-danger-bg hover:text-danger"
                    >
                      Hapus Foto
                    </Button>
                  </div>
                </div>
              </div>
            ) : (
              <div
                role="button"
                tabIndex={0}
                onClick={() => fileInputRef.current?.click()}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className={cn(
                  "flex h-28 cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed text-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                  isDragging
                    ? "border-primary bg-primary-container/40"
                    : "border-border-strong bg-cat-coffee-bg/45 hover:border-primary hover:bg-cat-coffee-bg/70",
                )}
              >
                <span className="flex size-10 items-center justify-center rounded-full bg-surface text-primary shadow-xs">
                  <ImagePlus className="size-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-cat-coffee-fg">
                    Ketuk untuk tambah foto produk
                  </p>
                  <p className="text-xs text-ink-muted">
                    JPG, PNG, WebP • Maks 5MB
                  </p>
                </div>
              </div>
            )}

            {imageError ? (
              <p className="text-xs font-medium text-danger">{imageError}</p>
            ) : null}
          </div>

          <Input
            id="menu-name"
            label={isEn ? "Item Name" : "Nama Menu"}
            placeholder={
              isEn ? "e.g., Iced Oat Latte" : "Contoh: Iced Oat Latte"
            }
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={100}
            disabled={isSaving}
          />

          <Input
            id="menu-description"
            label={
              isEn
                ? "Short Description (Optional)"
                : "Deskripsi Singkat (Opsional)"
            }
            placeholder={
              isEn
                ? "e.g., Double espresso with oat milk"
                : "Contoh: Espresso ganda dengan susu oat pilihan"
            }
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={300}
            disabled={isSaving}
          />

          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium text-ink-primary">
              {isEn ? "Pricing Mode" : "Cara Jual"}
            </span>
            <div className="flex flex-wrap gap-2">
              <Chip
                selected={pricingMode === "UNIT"}
                onClick={() => setPricingMode("UNIT")}
                disabled={isSaving}
              >
                {isEn ? "Per Unit (Pcs / Portion)" : "Per Satuan (Pcs / Porsi)"}
              </Chip>
              <Chip
                selected={pricingMode === "WEIGHT"}
                onClick={() => setPricingMode("WEIGHT")}
                disabled={isSaving}
              >
                {isEn ? "By Weight (Scale)" : "Berdasarkan Berat (Timbangan)"}
              </Chip>
            </div>
          </div>

          {pricingMode === "WEIGHT" ? (
            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium text-ink-primary">
                {isEn ? "Weight Unit" : "Satuan Harga"}
              </span>
              <div className="flex flex-wrap gap-2">
                {(["KG", "ONS_100G", "GRAM"] as const).map((unit) => (
                  <Chip
                    key={unit}
                    selected={weightUnit === unit}
                    onClick={() => setWeightUnit(unit)}
                    disabled={isSaving}
                  >
                    {getWeightUnitLabel(unit, language)}
                  </Chip>
                ))}
              </div>
            </div>
          ) : null}

          <Input
            id="menu-price"
            label={
              pricingMode === "WEIGHT"
                ? isEn
                  ? `Price (${getWeightUnitLabel(weightUnit, language)})`
                  : `Harga (${getWeightUnitLabel(weightUnit, language)})`
                : isEn
                  ? "Base Price"
                  : "Harga Dasar"
            }
            prefix="Rp"
            trailingSlot={
              pricingMode === "WEIGHT" ? (
                <span className="text-sm font-medium text-ink-secondary">
                  {getWeightUnitSuffix(weightUnit)}
                </span>
              ) : undefined
            }
            inputMode="numeric"
            placeholder="0"
            value={formattedPriceValue}
            onChange={(e) => setPriceIdr(formatIntegerInput(e.target.value))}
            className="font-semibold tabular-nums"
            disabled={isSaving}
          />

          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium text-ink-primary">
              {isEn ? "Category" : "Kategori"}
            </span>
            {categories.length === 0 ? (
              <p className="rounded-xl border border-border-subtle bg-surface-subtle p-3 text-xs text-ink-secondary">
                Belum ada kategori.{" "}
                <Link
                  href="/menu/kategori"
                  className="font-semibold text-primary hover:underline"
                >
                  Buat kategori terlebih dahulu →
                </Link>
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {categories.map((cat) => (
                  <Chip
                    key={cat.id}
                    selected={categoryId === cat.id}
                    onClick={() => setCategoryId(cat.id)}
                    disabled={isSaving}
                  >
                    {cat.name}
                  </Chip>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-ink-primary">
                {isEn ? "Link Variants" : "Tautkan Varian"}
              </span>
              <Link
                href="/menu/varian"
                className="text-xs font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary"
              >
                {isEn ? "Manage →" : "Kelola →"}
              </Link>
            </div>
            {variantGroups.length === 0 ? (
              <p className="rounded-xl border border-border-subtle bg-surface-subtle p-3 text-xs text-ink-secondary">
                Belum ada grup varian.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {variantGroups.map((vg) => (
                  <Chip
                    key={vg.id}
                    selected={selectedVariantGroupIds.includes(vg.id)}
                    onClick={() => toggleVariantGroup(vg.id)}
                    disabled={isSaving}
                  >
                    {vg.name}
                  </Chip>
                ))}
              </div>
            )}
            {pricingMode === "WEIGHT" ? (
              <p className="text-xs text-ink-muted">
                {isEn
                  ? "Variant add-on prices apply flat per weigh-in (not multiplied by weight)."
                  : "Tambahan harga varian berlaku tetap per timbangan (tidak dikali berat)."}
              </p>
            ) : null}
          </div>

          <div className="flex items-center justify-between gap-4 rounded-2xl border border-border-subtle bg-surface px-4 py-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ink-primary">
                {isEn ? "Active in Register" : "Aktif di Layar Kasir"}
              </p>
              <p className="mt-0.5 text-xs text-ink-secondary">
                {isEn
                  ? "Show this item while taking orders"
                  : "Tampilkan menu ini saat melayani transaksi"}
              </p>
            </div>
            <Switch
              checked={isActive}
              onCheckedChange={setIsActive}
              disabled={isSaving}
              aria-label={isEn ? "Active in Register" : "Aktif di Layar Kasir"}
            />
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

      <Modal
        open={deleteModalOpen}
        onClose={isDeleting ? () => {} : () => setDeleteModalOpen(false)}
        mobileSheet
        title={isEn ? "Delete Item?" : "Hapus Menu?"}
        description={
          item
            ? `Konfirmasi penghapusan "${item.name}" (${formatMenuPrice(item.priceIdr, item.pricingMode, item.weightUnit)}).`
            : undefined
        }
        footer={
          <>
            <Button
              variant="outlined"
              onClick={() => setDeleteModalOpen(false)}
              disabled={isDeleting}
            >
              Batal
            </Button>
            {item && item.orderItemCount > 0 && item.isActive ? (
              <Button
                variant="tonal"
                onClick={handleDeactivateInstead}
                disabled={isDeleting}
              >
                Nonaktifkan Saja
              </Button>
            ) : null}
            <Button
              variant="destructive"
              onClick={handleConfirmDelete}
              disabled={isDeleting}
            >
              {isDeleting ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  Menghapus...
                </>
              ) : (
                "Hapus Menu"
              )}
            </Button>
          </>
        }
      >
        {item && item.orderItemCount > 0 ? (
          <p className="text-sm leading-relaxed text-ink-secondary">
            Menu ini tercatat pada{" "}
            <span className="font-semibold text-ink-primary">
              {item.orderItemCount} transaksi lama
            </span>
            . Riwayat struk tetap aman karena tersimpan sebagai arsip. Anda juga
            bisa memilih{" "}
            <span className="font-semibold text-ink-primary">
              Nonaktifkan Saja
            </span>{" "}
            agar menu tersembunyi dari Kasir tanpa dihapus.
          </p>
        ) : (
          <p className="text-sm leading-relaxed text-ink-secondary">
            Menu dan foto produknya akan dihapus permanen dari katalog toko ini.
            Tindakan ini tidak dapat dibatalkan.
          </p>
        )}
      </Modal>
    </>
  );
}

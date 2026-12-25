"use client";

import { Loader2, Trash2 } from "lucide-react";
import { useState } from "react";
import { CategoryIcon } from "@/components/pos/category-icon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { SlideOverDrawer } from "@/components/ui/slide-over-drawer";
import { useToast } from "@/components/ui/toast";
import { cn, formatIdr } from "@/lib/format";
import { useI18n } from "@/lib/i18n/i18n-provider";
import {
  createCategorySchema,
  formatIntegerInput,
  updateCategorySchema,
} from "@/lib/menu/schemas";
import type { CategoryAdminDto } from "@/lib/menu/types";
import {
  CATEGORY_ICON_OPTIONS,
  CATEGORY_TONE_OPTIONS,
  getCategoryToneStyle,
  type CategoryIconKey,
  type CategoryToneKey,
} from "@/lib/pos/category-tone";

export interface EditCategoryDrawerProps {
  open: boolean;
  mode: "create" | "edit";
  category: CategoryAdminDto | null;
  totalCategories: number;
  onClose: () => void;
  onCategoriesReplaced: (categories: CategoryAdminDto[]) => void;
  onCategoryCreated: (created: CategoryAdminDto) => void;
}

export function EditCategoryDrawer(props: EditCategoryDrawerProps) {
  if (!props.open) return null;
  const formKey =
    props.mode === "edit" && props.category
      ? `edit-${props.category.id}-${props.category.sortOrder}-${props.category.name}`
      : `create-${props.totalCategories}`;
  return <EditCategoryDrawerContent key={formKey} {...props} />;
}

function EditCategoryDrawerContent({
  open,
  mode,
  category,
  totalCategories,
  onClose,
  onCategoriesReplaced,
  onCategoryCreated,
}: EditCategoryDrawerProps) {
  const { showToast } = useToast();
  const { t, language } = useI18n();
  const isEn = language === "EN";

  const isEdit = mode === "edit" && category !== null;

  const [name, setName] = useState(isEdit ? category.name : "");
  const [sortOrder, setSortOrder] = useState(
    isEdit ? category.sortOrder : totalCategories + 1,
  );
  const [iconKey, setIconKey] = useState<CategoryIconKey>(
    isEdit ? category.iconKey : "utensils",
  );
  const [colorTone, setColorTone] = useState<CategoryToneKey>(
    isEdit ? category.colorTone : "neutral",
  );

  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const previewTone = getCategoryToneStyle(colorTone);

  const handleSave = async () => {
    setFormError(null);
    const trimmedName = name.trim();
    const normalizedOrder = Math.max(1, sortOrder || 1);
    const candidate = {
      name: trimmedName,
      sortOrder: normalizedOrder,
      iconKey,
      colorTone,
    };
    const schema = isEdit ? updateCategorySchema : createCategorySchema;
    const precheck = schema.safeParse(candidate);
    if (!precheck.success) {
      setFormError(
        precheck.error.issues[0]?.message ?? "Data kategori tidak valid.",
      );
      return;
    }

    setIsSaving(true);
    try {
      if (isEdit) {
        const res = await fetch(`/api/categories/${category.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: trimmedName,
            sortOrder: normalizedOrder,
            iconKey,
            colorTone,
          }),
        });

        const data = (await res.json().catch(() => null)) as
          CategoryAdminDto[] | { error?: string } | null;

        if (!res.ok || !Array.isArray(data)) {
          const msg =
            data && !Array.isArray(data)
              ? data.error
              : "Gagal memperbarui kategori.";
          setFormError(msg ?? "Gagal memperbarui kategori.");
          return;
        }

        onCategoriesReplaced(data);
        showToast(`Kategori "${trimmedName}" berhasil diperbarui.`, "success");
        onClose();
      } else {
        const res = await fetch("/api/categories", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: trimmedName,
            sortOrder: normalizedOrder,
            iconKey,
            colorTone,
          }),
        });

        const data = (await res.json().catch(() => null)) as
          (CategoryAdminDto & { error?: string }) | null;

        if (!res.ok || !data || data.error) {
          setFormError(data?.error ?? "Gagal menambahkan kategori.");
          return;
        }

        onCategoryCreated(data);
        showToast(`Kategori "${data.name}" berhasil ditambahkan.`, "success");
        onClose();
      }
    } catch {
      setFormError("Terjadi gangguan jaringan. Coba lagi.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!category) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/categories/${category.id}`, {
        method: "DELETE",
      });
      const data = (await res.json().catch(() => null)) as {
        categories?: CategoryAdminDto[];
        error?: string;
      } | null;

      if (!res.ok) {
        showToast(data?.error ?? "Gagal menghapus kategori.", "error");
        setDeleteModalOpen(false);
        return;
      }

      if (data?.categories) {
        onCategoriesReplaced(data.categories);
      }
      showToast(`Kategori "${category.name}" berhasil dihapus.`, "success");
      setDeleteModalOpen(false);
      onClose();
    } catch {
      showToast("Terjadi gangguan jaringan. Coba lagi.", "error");
    } finally {
      setIsDeleting(false);
    }
  };

  const isDeleteBlocked = (category?.menuItemCount ?? 0) > 0;

  return (
    <>
      <SlideOverDrawer
        open={open}
        onClose={isSaving ? () => {} : onClose}
        title={isEdit ? t("menu.editCategory") : t("menu.addCategory")}
        description={
          isEdit
            ? `${category.name} • ${category.menuItemCount} ${isEn ? "linked items" : "menu tertaut"}`
            : isEn
              ? "Group menu items for easier browsing on the Register."
              : "Kelompokkan menu agar mudah dicari di layar Kasir."
        }
        width="lg"
        mobileVariant="sheet"
        headerActions={
          isEdit ? (
            <button
              type="button"
              onClick={() => setDeleteModalOpen(true)}
              aria-label={`Hapus kategori ${category.name}`}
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
              ) : isEn ? (
                "Save Category"
              ) : (
                "Simpan Kategori"
              )}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-5">
          <Input
            id="category-name"
            label={isEn ? "Category Name" : "Nama Kategori"}
            placeholder={
              isEn
                ? "e.g., Coffee, Tea, Mains"
                : "Contoh: Kopi, Teh, Makanan Berat"
            }
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={80}
            disabled={isSaving}
          />

          <Input
            id="category-sort-order"
            label={isEn ? "Display Order" : "Urutan Tampil"}
            inputMode="numeric"
            value={sortOrder === 0 ? "" : String(sortOrder)}
            onChange={(e) => setSortOrder(formatIntegerInput(e.target.value))}
            hint="Angka lebih kecil tampil lebih awal pada filter kategori Kasir. Urutan kategori lain akan disesuaikan otomatis."
            className="font-semibold tabular-nums"
            disabled={isSaving}
          />

          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium text-ink-primary">
              {isEn ? "Category Icon" : "Ikon Kategori"}
            </span>
            <div className="grid grid-cols-4 gap-2">
              {CATEGORY_ICON_OPTIONS.map((opt) => {
                const selected = iconKey === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setIconKey(opt.key)}
                    disabled={isSaving}
                    className={cn(
                      "flex min-h-[72px] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border p-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50",
                      selected
                        ? "border-2 border-primary bg-primary-container/35"
                        : "border-border-subtle bg-surface hover:border-border-strong hover:bg-surface-subtle",
                    )}
                  >
                    <span
                      className={cn(
                        "flex size-9 items-center justify-center rounded-xl",
                        previewTone.bgClass,
                      )}
                    >
                      <CategoryIcon
                        iconKey={opt.key}
                        className={cn("size-4", previewTone.fgClass)}
                      />
                    </span>
                    <span className="text-xs font-medium text-ink-primary">
                      {opt.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium text-ink-primary">
              {isEn ? "Accent Color" : "Warna Aksen"}
            </span>
            <div className="grid grid-cols-2 gap-2">
              {CATEGORY_TONE_OPTIONS.map((tone) => {
                const selected = colorTone === tone.key;
                return (
                  <button
                    key={tone.key}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setColorTone(tone.key)}
                    disabled={isSaving}
                    className={cn(
                      "flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50",
                      selected
                        ? "border-2 border-primary bg-primary-container/25"
                        : "border-border-subtle bg-surface hover:border-border-strong hover:bg-surface-subtle",
                    )}
                  >
                    <span
                      className={cn(
                        "flex size-7 shrink-0 items-center justify-center rounded-lg",
                        tone.bgClass,
                      )}
                    >
                      <CategoryIcon
                        iconKey={iconKey}
                        className={cn("size-4", tone.fgClass)}
                      />
                    </span>
                    <span className="text-sm font-medium text-ink-primary">
                      {tone.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {isEdit ? (
            <div className="flex flex-col gap-2">
              <span className="text-sm font-semibold text-ink-primary">
                Menu dalam Kategori Ini ({category.menuItemCount})
              </span>
              {category.menuItems.length === 0 ? (
                <div className="rounded-2xl border border-border-subtle bg-surface-subtle px-4 py-4 text-center text-xs text-ink-secondary">
                  Belum ada menu yang ditautkan ke kategori ini.
                </div>
              ) : (
                <ul className="divide-y divide-border-subtle overflow-hidden rounded-2xl border border-border-subtle bg-surface">
                  {category.menuItems.map((menu) => (
                    <li
                      key={menu.id}
                      className="flex items-center justify-between gap-3 px-4 py-3"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="truncate text-sm font-semibold text-ink-primary">
                          {menu.name}
                        </span>
                        {!menu.isActive ? (
                          <Badge variant="danger">Nonaktif</Badge>
                        ) : null}
                      </div>
                      <span className="shrink-0 text-sm font-bold text-primary tabular-nums">
                        {formatIdr(menu.priceIdr)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : null}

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
        title={
          isDeleteBlocked ? "Kategori Tidak Bisa Dihapus" : "Hapus Kategori?"
        }
        description={category ? `Kategori "${category.name}"` : undefined}
        footer={
          isDeleteBlocked ? (
            <Button variant="primary" onClick={() => setDeleteModalOpen(false)}>
              Tutup
            </Button>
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
                  "Hapus Kategori"
                )}
              </Button>
            </>
          )
        }
      >
        {isDeleteBlocked && category ? (
          <p className="text-sm leading-relaxed text-ink-secondary">
            Kategori masih digunakan oleh{" "}
            <span className="font-semibold text-ink-primary">
              {category.menuItemCount} menu
            </span>
            . Pindahkan menu tersebut ke kategori lain terlebih dahulu sebelum
            menghapus kategori ini.
          </p>
        ) : (
          <p className="text-sm leading-relaxed text-ink-secondary">
            Kategori yang belum memiliki menu akan dihapus permanen, dan urutan
            kategori lainnya akan dirapikan kembali.
          </p>
        )}
      </Modal>
    </>
  );
}

"use client";

import { Loader2, Plus, Trash2, X } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { SlideOverDrawer } from "@/components/ui/slide-over-drawer";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/lib/i18n/i18n-provider";
import {
  formatIntegerInput,
  upsertVariantGroupSchema,
} from "@/lib/menu/schemas";
import type { VariantGroupAdminDto } from "@/lib/menu/types";
import type { PosSelectionRule } from "@/lib/pos/types";

interface EditableOptionRow {
  localKey: string;
  id?: string;
  name: string;
  priceDeltaIdr: number;
}

const RULE_OPTIONS: ReadonlyArray<{
  value: PosSelectionRule;
  label: string;
}> = [
  { value: "OPTIONAL_SINGLE", label: "Opsional (0–1)" },
  { value: "REQUIRED_SINGLE", label: "Wajib (1)" },
  { value: "MULTIPLE", label: "Banyak (0+)" },
  { value: "CUSTOM", label: "Kustom" },
];

export interface EditVariantDrawerProps {
  open: boolean;
  mode: "create" | "edit";
  group: VariantGroupAdminDto | null;
  onClose: () => void;
  onSaved: (saved: VariantGroupAdminDto, mode: "create" | "edit") => void;
  onDeleted: (deletedId: string) => void;
}

export function EditVariantDrawer(props: EditVariantDrawerProps) {
  if (!props.open) return null;
  const formKey =
    props.mode === "edit" && props.group
      ? `edit-${props.group.id}-${props.group.options.map((o) => o.id).join(",")}`
      : "create";
  return <EditVariantDrawerContent key={formKey} {...props} />;
}

function EditVariantDrawerContent({
  open,
  mode,
  group,
  onClose,
  onSaved,
  onDeleted,
}: EditVariantDrawerProps) {
  const { showToast } = useToast();
  const { t, language } = useI18n();
  const isEn = language === "EN";
  const keyCounterRef = useRef(0);

  const isEdit = mode === "edit" && group !== null;

  const nextLocalKey = () => {
    keyCounterRef.current += 1;
    return `opt-${keyCounterRef.current}`;
  };

  const [name, setName] = useState(isEdit ? group.name : "");
  const [selectionRule, setSelectionRule] = useState<PosSelectionRule>(
    isEdit ? group.selectionRule : "OPTIONAL_SINGLE",
  );
  const [minSelect, setMinSelect] = useState(isEdit ? group.minSelect : 0);
  const [maxSelectText, setMaxSelectText] = useState(
    isEdit && group.maxSelect !== null ? String(group.maxSelect) : "",
  );
  const [options, setOptions] = useState<EditableOptionRow[]>(
    isEdit
      ? group.options.map((opt) => ({
          localKey: `db-${opt.id}`,
          id: opt.id,
          name: opt.name,
          priceDeltaIdr: opt.priceDeltaIdr,
        }))
      : [{ localKey: "new-1", name: "", priceDeltaIdr: 0 }],
  );

  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleRuleChange = (rule: PosSelectionRule) => {
    setSelectionRule(rule);
    if (rule === "OPTIONAL_SINGLE") {
      setMinSelect(0);
      setMaxSelectText("1");
    } else if (rule === "REQUIRED_SINGLE") {
      setMinSelect(1);
      setMaxSelectText("1");
    } else if (rule === "MULTIPLE") {
      setMinSelect(0);
      setMaxSelectText("");
    }
  };

  const handleAddOption = () => {
    setOptions((prev) => [
      ...prev,
      { localKey: nextLocalKey(), name: "", priceDeltaIdr: 0 },
    ]);
  };

  const handleUpdateOption = (
    localKey: string,
    patch: Partial<Pick<EditableOptionRow, "name" | "priceDeltaIdr">>,
  ) => {
    setOptions((prev) =>
      prev.map((row) =>
        row.localKey === localKey ? { ...row, ...patch } : row,
      ),
    );
  };

  const handleRemoveOption = (localKey: string) => {
    setOptions((prev) =>
      prev.length <= 1 ? prev : prev.filter((row) => row.localKey !== localKey),
    );
  };

  const handleSave = async () => {
    setFormError(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setFormError("Nama grup varian wajib diisi.");
      return;
    }

    if (options.length === 0) {
      setFormError("Minimal 1 opsi varian wajib ditambahkan.");
      return;
    }

    const cleanedOptions = options.map((opt) => ({
      ...(opt.id ? { id: opt.id } : {}),
      name: opt.name.trim(),
      priceDeltaIdr: opt.priceDeltaIdr,
    }));

    if (cleanedOptions.some((opt) => !opt.name)) {
      setFormError("Semua nama opsi varian wajib diisi.");
      return;
    }

    let resolvedMin = 0;
    let resolvedMax: number | null = null;
    if (selectionRule === "CUSTOM") {
      resolvedMin = Math.max(0, minSelect);
      const trimmedMax = maxSelectText.trim();
      if (trimmedMax !== "") {
        const parsedMax = formatIntegerInput(trimmedMax);
        if (parsedMax < 1) {
          setFormError(
            "Maks Pilih minimal 1, atau kosongkan untuk tanpa batas.",
          );
          return;
        }
        resolvedMax = parsedMax;
      }
    }

    const precheck = upsertVariantGroupSchema.safeParse({
      name: name.trim(),
      selectionRule,
      minSelect: selectionRule === "CUSTOM" ? resolvedMin : 0,
      maxSelect: selectionRule === "CUSTOM" ? resolvedMax : null,
      options: cleanedOptions,
    });
    if (!precheck.success) {
      setFormError(
        precheck.error.issues[0]?.message ?? "Data grup varian tidak valid.",
      );
      return;
    }

    setIsSaving(true);
    try {
      const url = isEdit ? `/api/variants/${group.id}` : "/api/variants";
      const method = isEdit ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmedName,
          selectionRule,
          minSelect: resolvedMin,
          maxSelect: resolvedMax,
          options: cleanedOptions,
        }),
      });

      const data = (await res.json().catch(() => null)) as
        (VariantGroupAdminDto & { error?: string }) | null;

      if (!res.ok || !data || data.error) {
        setFormError(data?.error ?? "Gagal menyimpan grup varian.");
        return;
      }

      onSaved(data, mode);
      showToast(
        isEdit
          ? `Grup varian "${data.name}" berhasil diperbarui.`
          : `Grup varian "${data.name}" berhasil ditambahkan.`,
        "success",
      );
      onClose();
    } catch {
      setFormError("Terjadi gangguan jaringan. Coba lagi.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!group) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/variants/${group.id}`, {
        method: "DELETE",
      });
      const data = (await res.json().catch(() => null)) as {
        deletedId?: string;
        error?: string;
      } | null;

      if (!res.ok) {
        showToast(data?.error ?? "Gagal menghapus grup varian.", "error");
        setDeleteModalOpen(false);
        return;
      }

      onDeleted(group.id);
      showToast(`Grup varian "${group.name}" berhasil dihapus.`, "success");
      setDeleteModalOpen(false);
      onClose();
    } catch {
      showToast("Terjadi gangguan jaringan. Coba lagi.", "error");
    } finally {
      setIsDeleting(false);
    }
  };

  const isDeleteBlocked = (group?.menuItemCount ?? 0) > 0;

  return (
    <>
      <SlideOverDrawer
        open={open}
        onClose={isSaving ? () => {} : onClose}
        title={isEdit ? t("menu.editVariant") : t("menu.addVariant")}
        description={
          isEdit
            ? `${group.name} • ${group.menuItemCount} ${isEn ? "linked items" : "menu tertaut"}`
            : isEn
              ? "Create add-on choices such as size, sugar level, or toppings."
              : "Buat pilihan tambahan seperti ukuran, level gula, atau topping."
        }
        width="lg"
        mobileVariant="fullscreen"
        headerActions={
          isEdit ? (
            <button
              type="button"
              onClick={() => setDeleteModalOpen(true)}
              aria-label={`Hapus grup varian ${group.name}`}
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
                "Save Variant"
              ) : (
                "Simpan Varian"
              )}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-5">
          <Input
            id="variant-group-name"
            label={isEn ? "Variant Group Name" : "Nama Grup Varian"}
            placeholder={
              isEn
                ? "e.g., Cup Size, Toppings"
                : "Contoh: Ukuran Gelas, Topping"
            }
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={80}
            disabled={isSaving}
          />

          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium text-ink-primary">
              {isEn ? "Selection Rule" : "Aturan Pilihan"}
            </span>
            <div className="grid grid-cols-2 gap-2.5">
              {RULE_OPTIONS.map((rule) => (
                <Chip
                  key={rule.value}
                  selected={selectionRule === rule.value}
                  onClick={() => handleRuleChange(rule.value)}
                  disabled={isSaving}
                  className="w-full justify-center rounded-xl"
                >
                  {rule.label}
                </Chip>
              ))}
            </div>

            {selectionRule === "CUSTOM" ? (
              <div className="mt-1 grid grid-cols-2 gap-3 rounded-2xl border border-border-subtle bg-surface-subtle p-3">
                <Input
                  id="variant-min-select"
                  label="Min Pilih"
                  inputMode="numeric"
                  placeholder="0"
                  value={minSelect === 0 ? "0" : String(minSelect)}
                  onChange={(e) =>
                    setMinSelect(formatIntegerInput(e.target.value))
                  }
                  className="tabular-nums"
                  disabled={isSaving}
                />
                <Input
                  id="variant-max-select"
                  label="Maks Pilih"
                  inputMode="numeric"
                  placeholder="Tanpa batas"
                  value={maxSelectText}
                  onChange={(e) =>
                    setMaxSelectText(e.target.value.replace(/[^\d]/g, ""))
                  }
                  className="tabular-nums"
                  disabled={isSaving}
                />
              </div>
            ) : null}
          </div>

          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-ink-primary">
                {isEn
                  ? `Variant Options (${options.length})`
                  : `Opsi Varian (${options.length})`}
              </span>
              <button
                type="button"
                onClick={handleAddOption}
                disabled={isSaving}
                className="inline-flex min-h-11 cursor-pointer items-center gap-1 rounded-full bg-active-pill px-3.5 text-xs font-semibold text-on-primary-container transition-colors hover:bg-primary-container focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50"
              >
                <Plus className="size-3.5" aria-hidden="true" />
                {isEn ? "Add Option" : "Tambah Opsi"}
              </button>
            </div>

            <div className="flex flex-col gap-2.5">
              {options.map((opt, idx) => (
                <div key={opt.localKey} className="flex items-center gap-2">
                  <div className="min-w-0 flex-1">
                    <Input
                      aria-label={`Nama opsi ${idx + 1}`}
                      placeholder="Nama opsi"
                      value={opt.name}
                      onChange={(e) =>
                        handleUpdateOption(opt.localKey, {
                          name: e.target.value,
                        })
                      }
                      maxLength={80}
                      disabled={isSaving}
                    />
                  </div>
                  <div className="w-[96px] shrink-0 md:w-[120px]">
                    <Input
                      aria-label={`Tambahan harga opsi ${idx + 1}`}
                      prefix="+Rp"
                      inputMode="numeric"
                      placeholder="0"
                      value={
                        opt.priceDeltaIdr === 0
                          ? "0"
                          : new Intl.NumberFormat("id-ID").format(
                              opt.priceDeltaIdr,
                            )
                      }
                      onChange={(e) =>
                        handleUpdateOption(opt.localKey, {
                          priceDeltaIdr: formatIntegerInput(e.target.value),
                        })
                      }
                      containerClassName="[&>div]:gap-1 [&>div]:px-2 md:[&>div]:gap-2 md:[&>div]:px-3"
                      className="font-semibold text-primary tabular-nums"
                      disabled={isSaving}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveOption(opt.localKey)}
                    disabled={isSaving || options.length <= 1}
                    aria-label={`Hapus opsi ${opt.name || idx + 1}`}
                    className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-danger-bg text-danger transition-colors hover:bg-danger hover:text-white focus-visible:outline-2 focus-visible:outline-danger disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <X className="size-4" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
            {options.length <= 1 ? (
              <p className="text-xs text-ink-muted">
                Minimal 1 opsi diperlukan dalam setiap grup varian.
              </p>
            ) : null}
          </div>

          {isEdit && group.menuItemCount > 0 ? (
            <div className="rounded-2xl border border-border-subtle bg-surface-subtle px-4 py-3">
              <p className="text-xs font-semibold text-ink-primary">
                Tertaut ke {group.menuItemCount} menu
              </p>
              <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                {group.linkedMenuItems
                  .slice(0, 6)
                  .map((m) => m.name)
                  .join(", ")}
                {group.linkedMenuItems.length > 6
                  ? ` dan ${group.linkedMenuItems.length - 6} menu lainnya`
                  : ""}
                . Lepaskan tautan menu terlebih dahulu jika ingin menghapus grup
                varian ini.
              </p>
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
          isDeleteBlocked
            ? "Grup Varian Tidak Bisa Dihapus"
            : "Hapus Grup Varian?"
        }
        description={group ? `Grup "${group.name}"` : undefined}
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
                  "Hapus Varian"
                )}
              </Button>
            </>
          )
        }
      >
        {isDeleteBlocked && group ? (
          <div className="flex flex-col gap-2 text-sm leading-relaxed text-ink-secondary">
            <p>
              Grup varian masih digunakan oleh{" "}
              <span className="font-semibold text-ink-primary">
                {group.menuItemCount} menu
              </span>
              . Lepaskan tautan varian dari menu berikut terlebih dahulu:
            </p>
            <ul className="max-h-40 list-disc overflow-y-auto pl-5 text-xs text-ink-primary">
              {group.linkedMenuItems.map((m) => (
                <li key={m.id}>{m.name}</li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="text-sm leading-relaxed text-ink-secondary">
            Grup varian beserta seluruh opsinya akan dihapus permanen. Tindakan
            ini tidak dapat dibatalkan.
          </p>
        )}
      </Modal>
    </>
  );
}

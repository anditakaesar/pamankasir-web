"use client";

import { NotebookPen, Scale } from "lucide-react";
import { useMemo, useState } from "react";
import { CategoryIcon } from "@/components/pos/category-icon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { QtyStepper } from "@/components/ui/qty-stepper";
import { cn, formatIdr } from "@/lib/format";
import { useI18n } from "@/lib/i18n/i18n-provider";
import { getCategoryToneStyle } from "@/lib/pos/category-tone";
import {
  calculateLineTotal,
  calculateVariantDeltaSum,
} from "@/lib/pos/pricing";
import type {
  CartLine,
  PosMenuItem,
  SelectedVariantOption,
} from "@/lib/pos/types";
import {
  formatGramsForInput,
  formatMenuPrice,
  formatWeightRateLine,
  getDefaultWeightInputUnit,
  getWeightPresets,
  parseWeightInputToGrams,
  type WeightInputUnit,
} from "@/lib/pos/weight";
import {
  collectSelectedOptions,
  formatVariantOptionLabel,
  getDefaultVariantSelection,
  getRuleBadgeLabel,
  isGroupRequired,
  toggleVariantOption,
  validateAllVariantGroups,
  validateGroupSelection,
} from "@/lib/pos/variant-rules";

export interface VariantPickerModalProps {
  open: boolean;
  mode: "add" | "edit";
  item: PosMenuItem;
  initialLine?: CartLine;
  onClose: () => void;
  onConfirm: (payload: {
    existingLineKey?: string;
    item: PosMenuItem;
    selectedOptions: SelectedVariantOption[];
    itemNote: string;
    qty: number;
    weightGrams?: number | null;
  }) => void;
}

function buildInitialSelections(
  item: PosMenuItem,
  initialLine?: CartLine,
): Record<string, string[]> {
  if (!initialLine) {
    return getDefaultVariantSelection(item.variantGroups);
  }

  const selections: Record<string, string[]> = {};
  for (const group of item.variantGroups) {
    const validOptionIds = new Set(group.options.map((o) => o.id));
    selections[group.id] = initialLine.selectedOptions
      .filter(
        (opt) => opt.groupId === group.id && validOptionIds.has(opt.optionId),
      )
      .map((opt) => opt.optionId);
  }
  return selections;
}

export function VariantPickerModal({
  open,
  mode,
  item,
  initialLine,
  onClose,
  onConfirm,
}: VariantPickerModalProps) {
  const { t, language } = useI18n();
  const isEn = language === "EN";
  const isWeight = item.pricingMode === "WEIGHT";
  const weightUnit = item.weightUnit ?? "KG";

  const [selectionsByGroup, setSelectionsByGroup] = useState<
    Record<string, string[]>
  >(() => buildInitialSelections(item, initialLine));
  const [itemNote, setItemNote] = useState(() => initialLine?.itemNote ?? "");
  const [qty, setQty] = useState(() => initialLine?.qty ?? 1);
  const [weightInputUnit, setWeightInputUnit] = useState<WeightInputUnit>(() =>
    getDefaultWeightInputUnit(weightUnit),
  );
  const [weightInput, setWeightInput] = useState<string>(() =>
    isWeight && initialLine?.weightGrams
      ? formatGramsForInput(
          initialLine.weightGrams,
          getDefaultWeightInputUnit(weightUnit),
          language,
        )
      : "",
  );
  const [showErrors, setShowErrors] = useState(false);

  const tone = getCategoryToneStyle(item.categoryColorTone);

  const parsedWeightGrams = useMemo(
    () => (isWeight ? parseWeightInputToGrams(weightInput, weightInputUnit) : null),
    [isWeight, weightInput, weightInputUnit],
  );

  const selectedOptions = useMemo(
    () => collectSelectedOptions(item.variantGroups, selectionsByGroup),
    [item.variantGroups, selectionsByGroup],
  );

  const variantDeltaSum = useMemo(
    () => calculateVariantDeltaSum(selectedOptions),
    [selectedOptions],
  );

  const lineTotalIdr = useMemo(
    () =>
      calculateLineTotal({
        pricingMode: item.pricingMode,
        basePriceIdr: item.priceIdr,
        selectedOptions,
        qty: isWeight ? 1 : qty,
        weightUnit: isWeight ? weightUnit : null,
        weightGrams: parsedWeightGrams,
      }),
    [item.pricingMode, item.priceIdr, selectedOptions, isWeight, qty, weightUnit, parsedWeightGrams],
  );

  const validation = useMemo(
    () =>
      validateAllVariantGroups(item.variantGroups, selectionsByGroup, language),
    [item.variantGroups, selectionsByGroup, language],
  );

  const weightPresets = useMemo(
    () => (isWeight ? getWeightPresets(weightUnit) : []),
    [isWeight, weightUnit],
  );

  const handleSwitchWeightUnit = (nextUnit: WeightInputUnit) => {
    if (nextUnit === weightInputUnit) return;
    if (parsedWeightGrams !== null) {
      setWeightInput(formatGramsForInput(parsedWeightGrams, nextUnit, language));
    }
    setWeightInputUnit(nextUnit);
  };

  const handleSelectWeightPreset = (grams: number) => {
    setWeightInput(formatGramsForInput(grams, weightInputUnit, language));
  };

  const handleToggle = (groupId: string, optionId: string) => {
    const group = item.variantGroups.find((g) => g.id === groupId);
    if (!group) return;

    setSelectionsByGroup((prev) => ({
      ...prev,
      [groupId]: toggleVariantOption(group, prev[groupId] ?? [], optionId),
    }));
  };

  const isWeightValid = !isWeight || parsedWeightGrams !== null;

  const handleSubmit = () => {
    if (!validation.isValid || !isWeightValid) {
      setShowErrors(true);
      return;
    }

    onConfirm({
      existingLineKey: mode === "edit" ? initialLine?.lineKey : undefined,
      item,
      selectedOptions,
      itemNote,
      qty: isWeight ? 1 : qty,
      weightGrams: isWeight ? parsedWeightGrams : null,
    });
  };

  const headerContent = (
    <div className="flex items-center gap-3.5">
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
            className={cn("size-6", tone.fgClass)}
          />
        )}
      </div>

      <div className="min-w-0">
        <h2 className="truncate text-lg font-semibold text-ink-primary">
          {item.name}
        </h2>
        <p className="mt-0.5 text-sm font-medium text-ink-secondary tabular-nums">
          {isWeight
            ? isEn
              ? "Price"
              : "Harga"
            : isEn
              ? "Base price"
              : "Harga dasar"}
          : {formatMenuPrice(item.priceIdr, item.pricingMode, item.weightUnit)}
        </p>
      </div>
    </div>
  );

  const footer = (
    <div className="flex w-full items-center gap-3">
      {!isWeight ? (
        <QtyStepper
          value={qty}
          onChange={setQty}
          min={1}
          size="md"
          className="shrink-0"
        />
      ) : null}
      <Button
        size="lg"
        onClick={handleSubmit}
        disabled={isWeight && parsedWeightGrams === null}
        className="flex-1 whitespace-nowrap"
      >
        {mode === "edit" ? (
          <>
            <span className="tabular-nums md:hidden">
              {t("common.save")} • {formatIdr(lineTotalIdr)}
            </span>
            <span className="hidden tabular-nums md:inline">
              {t("variant.saveChanges", { total: formatIdr(lineTotalIdr) })}
            </span>
          </>
        ) : (
          <>
            <span className="tabular-nums md:hidden">
              {t("common.add")} • {formatIdr(lineTotalIdr)}
            </span>
            <span className="hidden tabular-nums md:inline">
              {t("variant.addToOrder", { total: formatIdr(lineTotalIdr) })}
            </span>
          </>
        )}
      </Button>
    </div>
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      mobileSheet
      ariaLabel={item.name}
      headerContent={headerContent}
      footer={footer}
      className="max-w-[560px]"
    >
      <div className="flex flex-col gap-5">
        {isWeight ? (
          <section className="flex flex-col gap-3 rounded-2xl border border-border-subtle bg-surface-subtle p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Scale className="size-4 text-primary" aria-hidden="true" />
                <span className="text-sm font-semibold text-ink-primary">
                  {isEn ? "Enter Weight" : "Masukkan Berat"}
                </span>
              </div>
              <div
                role="group"
                aria-label={isEn ? "Weight input unit" : "Satuan input berat"}
                className="inline-flex rounded-xl border border-border-subtle bg-surface p-0.5"
              >
                {(["KG", "GRAM"] as const).map((u) => (
                  <button
                    key={u}
                    type="button"
                    aria-pressed={weightInputUnit === u}
                    onClick={() => handleSwitchWeightUnit(u)}
                    className={cn(
                      "min-h-8 min-w-11 cursor-pointer rounded-lg px-2.5 text-xs font-semibold transition-colors",
                      weightInputUnit === u
                        ? "bg-primary text-white"
                        : "text-ink-secondary hover:text-ink-primary",
                    )}
                  >
                    {u === "KG" ? "kg" : "g"}
                  </button>
                ))}
              </div>
            </div>

            <Input
              id="weight-entry-input"
              inputMode="decimal"
              autoFocus
              placeholder={weightInputUnit === "KG" ? "0,5" : "500"}
              value={weightInput}
              onChange={(e) => setWeightInput(e.target.value)}
              trailingSlot={
                <span className="text-sm font-semibold text-ink-secondary">
                  {weightInputUnit === "KG" ? "kg" : "g"}
                </span>
              }
              error={
                showErrors && parsedWeightGrams === null
                  ? isEn
                    ? "Enter a valid weight (min 1 g, max 1,000 kg)."
                    : "Masukkan berat yang valid (min 1 g, maks 1.000 kg)."
                  : undefined
              }
              className="text-lg font-bold tabular-nums"
            />

            <div className="flex flex-wrap gap-2">
              {weightPresets.map((preset) => (
                <Chip
                  key={preset.grams}
                  selected={parsedWeightGrams === preset.grams}
                  onClick={() => handleSelectWeightPreset(preset.grams)}
                >
                  {preset.label}
                </Chip>
              ))}
            </div>

            {parsedWeightGrams !== null ? (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-primary/20 bg-surface px-3 py-2 text-xs">
                <span className="text-ink-secondary tabular-nums">
                  {formatWeightRateLine(
                    parsedWeightGrams,
                    weightUnit,
                    item.priceIdr,
                    language,
                  )}
                  {variantDeltaSum > 0
                    ? ` + ${formatIdr(variantDeltaSum)}`
                    : ""}
                </span>
                <span className="font-bold text-primary tabular-nums">
                  {formatIdr(lineTotalIdr)}
                </span>
              </div>
            ) : (
              <p className="text-xs text-ink-muted">
                {isEn
                  ? `Tap a preset or enter weight in ${weightInputUnit === "KG" ? "kg (e.g. 0.75)" : "grams (e.g. 750)"}.`
                  : `Pilih cepat atau ketik berat dalam ${weightInputUnit === "KG" ? "kg (contoh: 0,75)" : "gram (contoh: 750)"}.`}
              </p>
            )}
          </section>
        ) : null}

        {isWeight && item.variantGroups.length > 0 ? (
          <p className="-mt-2 text-xs text-ink-muted">
            {isEn
              ? "Variant add-ons apply flat per weigh-in."
              : "Tambahan harga varian berlaku tetap per timbangan."}
          </p>
        ) : null}

        {item.variantGroups.map((group) => {
          const selectedIds = selectionsByGroup[group.id] ?? [];
          const required = isGroupRequired(group);
          const groupCheck = validateGroupSelection(
            group,
            selectedIds,
            language,
          );
          const showGroupError = showErrors && !groupCheck.valid;

          return (
            <fieldset key={group.id} className="flex flex-col gap-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <legend className="text-sm font-semibold text-ink-primary">
                  {group.name}
                </legend>
                <Badge variant={required ? "primary" : "neutral"}>
                  {getRuleBadgeLabel(group, language)}
                </Badge>
              </div>

              <div className="flex flex-wrap gap-2">
                {group.options.map((opt) => {
                  const isSelected = selectedIds.includes(opt.id);
                  const maxReached =
                    !isSelected &&
                    group.selectionRule === "CUSTOM" &&
                    group.maxSelect !== null &&
                    group.maxSelect > 1 &&
                    selectedIds.length >= group.maxSelect;

                  return (
                    <Chip
                      key={opt.id}
                      selected={isSelected}
                      disabled={maxReached}
                      onClick={() => handleToggle(group.id, opt.id)}
                    >
                      {formatVariantOptionLabel(opt)}
                    </Chip>
                  );
                })}
              </div>

              {showGroupError && groupCheck.error ? (
                <p className="text-xs font-medium text-danger" role="alert">
                  {groupCheck.error}
                </p>
              ) : null}
            </fieldset>
          );
        })}

        <Input
          id="variant-item-note"
          label={t("variant.itemNoteLabel")}
          placeholder={t("variant.itemNotePlaceholder")}
          leadingIcon={<NotebookPen className="size-4" />}
          value={itemNote}
          maxLength={240}
          onChange={(e) => setItemNote(e.target.value)}
        />
      </div>
    </Modal>
  );
}

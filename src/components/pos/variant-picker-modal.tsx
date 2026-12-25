"use client";

import { NotebookPen } from "lucide-react";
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
import { calculateLineUnitPrice } from "@/lib/pos/pricing";
import type {
  CartLine,
  PosMenuItem,
  SelectedVariantOption,
} from "@/lib/pos/types";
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
  const [selectionsByGroup, setSelectionsByGroup] = useState<
    Record<string, string[]>
  >(() => buildInitialSelections(item, initialLine));
  const [itemNote, setItemNote] = useState(() => initialLine?.itemNote ?? "");
  const [qty, setQty] = useState(() => initialLine?.qty ?? 1);
  const [showErrors, setShowErrors] = useState(false);

  const tone = getCategoryToneStyle(item.categoryColorTone);

  const selectedOptions = useMemo(
    () => collectSelectedOptions(item.variantGroups, selectionsByGroup),
    [item.variantGroups, selectionsByGroup],
  );

  const unitPriceIdr = useMemo(
    () => calculateLineUnitPrice(item.priceIdr, selectedOptions),
    [item.priceIdr, selectedOptions],
  );
  const lineTotalIdr = unitPriceIdr * qty;

  const validation = useMemo(
    () =>
      validateAllVariantGroups(item.variantGroups, selectionsByGroup, language),
    [item.variantGroups, selectionsByGroup, language],
  );

  const handleToggle = (groupId: string, optionId: string) => {
    const group = item.variantGroups.find((g) => g.id === groupId);
    if (!group) return;

    setSelectionsByGroup((prev) => ({
      ...prev,
      [groupId]: toggleVariantOption(group, prev[groupId] ?? [], optionId),
    }));
  };

  const handleSubmit = () => {
    if (!validation.isValid) {
      setShowErrors(true);
      return;
    }

    onConfirm({
      existingLineKey: mode === "edit" ? initialLine?.lineKey : undefined,
      item,
      selectedOptions,
      itemNote,
      qty,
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
          {language === "EN" ? "Base price" : "Harga dasar"}:{" "}
          {formatIdr(item.priceIdr)}
        </p>
      </div>
    </div>
  );

  const footer = (
    <div className="flex w-full items-center gap-3">
      <QtyStepper
        value={qty}
        onChange={setQty}
        min={1}
        size="md"
        className="shrink-0"
      />
      <Button
        size="lg"
        onClick={handleSubmit}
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

import { formatIdr } from "../format";
import type {
  PosVariantGroup,
  PosVariantOption,
  SelectedVariantOption,
} from "./types";

export interface GroupValidationResult {
  valid: boolean;
  error?: string;
}

export function validateGroupSelection(
  group: Pick<
    PosVariantGroup,
    "name" | "selectionRule" | "minSelect" | "maxSelect"
  >,
  selectedOptionIds: string[],
): GroupValidationResult {
  const uniqueCount = new Set(selectedOptionIds).size;

  switch (group.selectionRule) {
    case "OPTIONAL_SINGLE":
      if (uniqueCount > 1) {
        return {
          valid: false,
          error: `${group.name}: pilih maksimal 1 opsi.`,
        };
      }
      return { valid: true };

    case "REQUIRED_SINGLE":
      if (uniqueCount !== 1) {
        return {
          valid: false,
          error: `${group.name}: wajib pilih 1 opsi.`,
        };
      }
      return { valid: true };

    case "MULTIPLE":
      return { valid: true };

    case "CUSTOM": {
      const min = Math.max(0, group.minSelect);
      const max = group.maxSelect;

      if (uniqueCount < min) {
        return {
          valid: false,
          error: `${group.name}: pilih minimal ${min} opsi.`,
        };
      }
      if (max !== null && uniqueCount > max) {
        return {
          valid: false,
          error: `${group.name}: pilih maksimal ${max} opsi.`,
        };
      }
      return { valid: true };
    }
  }
}

export function validateAllVariantGroups(
  groups: PosVariantGroup[],
  selectionsByGroup: Record<string, string[]>,
): { isValid: boolean; errorsByGroup: Record<string, string> } {
  const errorsByGroup: Record<string, string> = {};

  for (const group of groups) {
    const selected = selectionsByGroup[group.id] ?? [];
    const result = validateGroupSelection(group, selected);
    if (!result.valid && result.error) {
      errorsByGroup[group.id] = result.error;
    }
  }

  return {
    isValid: Object.keys(errorsByGroup).length === 0,
    errorsByGroup,
  };
}

export function isGroupRequired(
  group: Pick<PosVariantGroup, "selectionRule" | "minSelect">,
): boolean {
  if (group.selectionRule === "REQUIRED_SINGLE") return true;
  if (group.selectionRule === "CUSTOM" && group.minSelect > 0) return true;
  return false;
}

export function getRuleBadgeLabel(
  group: Pick<PosVariantGroup, "selectionRule" | "minSelect" | "maxSelect">,
): string {
  switch (group.selectionRule) {
    case "REQUIRED_SINGLE":
      return "Wajib • Pilih 1";
    case "OPTIONAL_SINGLE":
      return "Opsional • Pilih 1";
    case "MULTIPLE":
      return "Pilih Banyak";
    case "CUSTOM": {
      const min = Math.max(0, group.minSelect);
      const max = group.maxSelect;
      if (min > 0 && max !== null) {
        return min === max
          ? `Wajib • Pilih ${min}`
          : `Min ${min} • Maks ${max}`;
      }
      if (min > 0) {
        return `Wajib • Min ${min}`;
      }
      if (max !== null) {
        return `Opsional • Maks ${max}`;
      }
      return "Pilih Banyak";
    }
  }
}

export function toggleVariantOption(
  group: Pick<PosVariantGroup, "selectionRule" | "maxSelect">,
  currentIds: string[],
  optionId: string,
): string[] {
  const isSelected = currentIds.includes(optionId);

  if (group.selectionRule === "REQUIRED_SINGLE") {
    return [optionId];
  }

  if (group.selectionRule === "OPTIONAL_SINGLE") {
    return isSelected ? [] : [optionId];
  }

  if (isSelected) {
    return currentIds.filter((id) => id !== optionId);
  }

  if (group.selectionRule === "CUSTOM" && group.maxSelect !== null) {
    if (group.maxSelect === 1) {
      return [optionId];
    }
    if (currentIds.length >= group.maxSelect) {
      return currentIds;
    }
  }

  return [...currentIds, optionId];
}

export function getDefaultVariantSelection(
  groups: PosVariantGroup[],
): Record<string, string[]> {
  const defaults: Record<string, string[]> = {};

  for (const group of groups) {
    if (group.selectionRule === "REQUIRED_SINGLE" && group.options.length > 0) {
      defaults[group.id] = [group.options[0].id];
    } else {
      defaults[group.id] = [];
    }
  }

  return defaults;
}

export function formatVariantOptionLabel(
  option: Pick<PosVariantOption, "name" | "priceDeltaIdr">,
): string {
  if (option.priceDeltaIdr === 0) {
    return option.name;
  }
  return `${option.name} (+${formatIdr(option.priceDeltaIdr)})`;
}

export function normalizeItemNote(note: string): string {
  return note.trim().replace(/\s+/g, " ");
}

export function buildCartLineKey(
  menuItemId: string,
  selectedOptionIds: string[],
  itemNote: string,
): string {
  const sortedIds = [...new Set(selectedOptionIds)].sort().join(",");
  const normalizedNote = normalizeItemNote(itemNote).toLowerCase();
  return `${menuItemId}|${sortedIds}|${normalizedNote}`;
}

export function buildVariantSummary(
  selectedOptions: Pick<SelectedVariantOption, "name">[],
): string {
  return selectedOptions.map((opt) => opt.name).join(", ");
}

export function collectSelectedOptions(
  groups: PosVariantGroup[],
  selectionsByGroup: Record<string, string[]>,
): SelectedVariantOption[] {
  const collected: SelectedVariantOption[] = [];

  for (const group of groups) {
    const selectedIds = new Set(selectionsByGroup[group.id] ?? []);
    for (const option of group.options) {
      if (selectedIds.has(option.id)) {
        collected.push({
          optionId: option.id,
          groupId: group.id,
          groupName: group.name,
          name: option.name,
          priceDeltaIdr: option.priceDeltaIdr,
        });
      }
    }
  }

  return collected;
}

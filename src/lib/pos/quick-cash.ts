import { formatIdr } from "../format";

export interface QuickCashOption {
  label: string;
  amount: number;
  isExact: boolean;
}

const ROUND_STEPS = [5000, 10000, 20000, 50000, 100000];

/**
 * Generates "Uang Pas" followed by up to 3 distinct rounded Indonesian Rupiah
 * bill suggestions strictly above `grandTotalIdr`.
 */
export function getQuickCashOptions(
  grandTotalIdr: number,
  exactLabel = "Uang Pas",
): QuickCashOption[] {
  const safeTotal = Number.isFinite(grandTotalIdr)
    ? Math.max(0, Math.round(grandTotalIdr))
    : 0;

  const options: QuickCashOption[] = [
    { label: exactLabel, amount: safeTotal, isExact: true },
  ];

  if (safeTotal <= 0) {
    return options;
  }

  const seen = new Set<number>([safeTotal]);
  const candidates: number[] = [];

  for (const step of ROUND_STEPS) {
    const rounded = Math.ceil((safeTotal + 1) / step) * step;
    if (!seen.has(rounded)) {
      seen.add(rounded);
      candidates.push(rounded);
    }
  }

  candidates.sort((a, b) => a - b);

  for (const amount of candidates.slice(0, 3)) {
    options.push({
      label: formatIdr(amount),
      amount,
      isExact: false,
    });
  }

  return options;
}

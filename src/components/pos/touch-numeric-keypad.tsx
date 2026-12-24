"use client";

import { Delete } from "lucide-react";
import { useEffect } from "react";
import { cn } from "@/lib/format";
import { useI18n } from "@/lib/i18n/i18n-provider";

const KEYPAD_KEYS = [
  "7",
  "8",
  "9",
  "4",
  "5",
  "6",
  "1",
  "2",
  "3",
  "000",
  "0",
  "BACKSPACE",
] as const;

export interface TouchNumericKeypadProps {
  onDigit: (digit: string) => void;
  onBackspace: () => void;
  onClear: () => void;
  disabled?: boolean;
  keyboardEnabled?: boolean;
}

export function TouchNumericKeypad({
  onDigit,
  onBackspace,
  onClear,
  disabled = false,
  keyboardEnabled = true,
}: TouchNumericKeypadProps) {
  const { t, language } = useI18n();
  useEffect(() => {
    if (disabled || !keyboardEnabled) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        onDigit(e.key);
      } else if (e.key === "Backspace") {
        e.preventDefault();
        onBackspace();
      } else if (e.key === "Escape") {
        e.preventDefault();
        onClear();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [disabled, keyboardEnabled, onDigit, onBackspace, onClear]);

  return (
    <div
      role="group"
      aria-label={
        language === "EN" ? "Cash numeric keypad" : "Keypad nominal tunai"
      }
      className="grid grid-cols-3 gap-2.5"
    >
      {KEYPAD_KEYS.map((key) => {
        const isBackspace = key === "BACKSPACE";
        return (
          <button
            key={key}
            type="button"
            disabled={disabled}
            aria-label={isBackspace ? t("payment.backspaceAria") : key}
            onClick={() => (isBackspace ? onBackspace() : onDigit(key))}
            className={cn(
              "inline-flex min-h-[52px] cursor-pointer items-center justify-center rounded-xl border border-border-subtle text-lg font-semibold transition-colors select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50",
              isBackspace
                ? "bg-surface-tonal text-ink-secondary hover:bg-border-subtle hover:text-ink-primary"
                : "bg-surface-subtle text-ink-primary tabular-nums hover:border-border-strong hover:bg-surface-tonal",
            )}
          >
            {isBackspace ? (
              <Delete className="size-5" aria-hidden="true" />
            ) : (
              key
            )}
          </button>
        );
      })}
    </div>
  );
}

"use client";

import { Search, X } from "lucide-react";
import type { InputHTMLAttributes } from "react";
import { cn } from "@/lib/format";

export interface SearchInputProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "onChange"
> {
  value: string;
  onChange: (value: string) => void;
  clearLabel?: string;
}

export function SearchInput({
  value,
  onChange,
  placeholder = "Cari...",
  clearLabel = "Hapus pencarian",
  className,
  ...props
}: SearchInputProps) {
  return (
    <div
      className={cn(
        "flex min-h-12 items-center gap-2 rounded-full bg-surface-tonal px-4 transition-colors focus-within:ring-2 focus-within:ring-primary/25 md:min-h-11",
        className,
      )}
    >
      <Search className="size-4 shrink-0 text-ink-muted" aria-hidden="true" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="min-h-12 w-full bg-transparent text-base text-ink-primary placeholder:text-ink-muted focus:outline-none md:min-h-11 md:text-sm"
        {...props}
      />
      {value ? (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label={clearLabel}
          className="inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-border-subtle hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-primary"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}

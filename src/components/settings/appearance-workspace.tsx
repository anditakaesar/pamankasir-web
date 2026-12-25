"use client";

import { Check, Moon, Palette, RotateCcw, Sun } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { MobileTopBar } from "@/components/layout/mobile-top-bar";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/format";
import { useI18n } from "@/lib/i18n/i18n-provider";
import type { AppTheme } from "@/lib/pos/types";
import { useTheme } from "@/lib/theme/theme-provider";
import {
  getThemeDescription,
  getThemeLabel,
  THEME_LIST,
  type ThemeDefinition,
} from "@/lib/theme/themes";

export interface AppearanceWorkspaceProps {
  initialTheme: AppTheme;
}

function ThemeMiniPreview({ theme }: { theme: ThemeDefinition }) {
  const { preview } = theme;
  return (
    <div
      aria-hidden="true"
      className="flex h-28 w-full overflow-hidden rounded-xl border"
      style={{
        backgroundColor: preview.canvas,
        borderColor: preview.borderSubtle,
      }}
    >
      {/* Mini Nav Rail */}
      <div
        className="flex w-9 shrink-0 flex-col items-center gap-1.5 border-r py-2.5"
        style={{
          backgroundColor: preview.surface,
          borderColor: preview.borderSubtle,
        }}
      >
        <span
          className="size-4 rounded-md"
          style={{ backgroundColor: preview.primary }}
        />
        <span
          className="h-2.5 w-5 rounded-full"
          style={{ backgroundColor: preview.activePill }}
        />
        <span
          className="h-2 w-4 rounded-full opacity-50"
          style={{ backgroundColor: preview.surfaceTonal }}
        />
        <span
          className="h-2 w-4 rounded-full opacity-50"
          style={{ backgroundColor: preview.surfaceTonal }}
        />
      </div>

      {/* Mini Content + Ticket */}
      <div className="flex min-w-0 flex-1 gap-2 p-2.5">
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          {/* Category pills */}
          <div className="flex gap-1">
            <span
              className="h-2.5 w-10 rounded-full"
              style={{ backgroundColor: preview.activePill }}
            />
            <span
              className="h-2.5 w-8 rounded-full"
              style={{ backgroundColor: preview.surfaceTonal }}
            />
          </div>
          {/* Mini product grid */}
          <div className="grid flex-1 grid-cols-2 gap-1.5">
            <div
              className="flex flex-col justify-between rounded-lg border p-1.5"
              style={{
                backgroundColor: preview.surface,
                borderColor: preview.primary,
              }}
            >
              <span
                className="h-1.5 w-3/4 rounded-full"
                style={{ backgroundColor: preview.inkPrimary }}
              />
              <span
                className="h-1.5 w-1/2 rounded-full"
                style={{ backgroundColor: preview.primary }}
              />
            </div>
            <div
              className="flex flex-col justify-between rounded-lg border p-1.5"
              style={{
                backgroundColor: preview.surface,
                borderColor: preview.borderSubtle,
              }}
            >
              <span
                className="h-1.5 w-2/3 rounded-full"
                style={{ backgroundColor: preview.inkPrimary }}
              />
              <span
                className="h-1.5 w-1/2 rounded-full opacity-60"
                style={{ backgroundColor: preview.inkMuted }}
              />
            </div>
          </div>
        </div>

        {/* Mini Ticket Pane */}
        <div
          className="flex w-16 shrink-0 flex-col justify-between rounded-lg border p-1.5"
          style={{
            backgroundColor: preview.surface,
            borderColor: preview.borderSubtle,
          }}
        >
          <div className="flex flex-col gap-1">
            <span
              className="h-1.5 w-10 rounded-full"
              style={{ backgroundColor: preview.inkPrimary }}
            />
            <span
              className="h-1.5 w-8 rounded-full opacity-55"
              style={{ backgroundColor: preview.inkMuted }}
            />
          </div>
          <span
            className="h-4 w-full rounded-md"
            style={{ backgroundColor: preview.primary }}
          />
        </div>
      </div>
    </div>
  );
}

export function AppearanceWorkspace({
  initialTheme,
}: AppearanceWorkspaceProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const { language, t } = useI18n();
  const { savedTheme, activeTheme, previewTheme, clearPreview, commitTheme } =
    useTheme();

  const [isSaving, setIsSaving] = useState(false);

  // Revert any unsaved live preview if the user leaves the Appearance page
  useEffect(() => {
    return () => {
      clearPreview();
    };
  }, [clearPreview]);

  const effectiveSavedTheme = savedTheme ?? initialTheme;
  const hasUnsavedChanges = activeTheme !== effectiveSavedTheme;

  const lightThemes = THEME_LIST.filter((item) => item.mode === "light");
  const darkThemes = THEME_LIST.filter((item) => item.mode === "dark");

  const handleSave = async () => {
    if (!hasUnsavedChanges || isSaving) return;

    const targetTheme = activeTheme;
    setIsSaving(true);

    try {
      const res = await fetch("/api/store/theme", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ theme: targetTheme }),
      });

      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        showToast(body?.error ?? t("appearance.saveError"), "error");
        return;
      }

      commitTheme(targetTheme);
      showToast(
        t("appearance.saveSuccess", {
          themeName: getThemeLabel(targetTheme, language),
        }),
        "success",
      );
      router.refresh();
    } catch {
      showToast(t("common.networkError"), "error");
    } finally {
      setIsSaving(false);
    }
  };

  const renderThemeCard = (theme: ThemeDefinition) => {
    const isSelected = activeTheme === theme.id;
    const isSaved = effectiveSavedTheme === theme.id;
    const label = getThemeLabel(theme.id, language);
    const description = getThemeDescription(theme.id, language);

    return (
      <button
        key={theme.id}
        type="button"
        role="radio"
        aria-checked={isSelected}
        disabled={isSaving}
        onClick={() => previewTheme(theme.id)}
        className={cn(
          "group flex cursor-pointer flex-col gap-3 rounded-2xl border p-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-70",
          isSelected
            ? "border-2 border-primary bg-primary-tint shadow-xs"
            : "border-border-subtle bg-surface hover:border-border-strong hover:bg-surface-subtle",
        )}
      >
        <ThemeMiniPreview theme={theme} />

        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <p className="truncate text-sm font-bold text-ink-primary">
                {label}
              </p>
              {isSaved ? (
                <span className="inline-flex shrink-0 items-center rounded-full bg-active-pill px-2 py-0.5 text-[11px] font-semibold text-on-primary-container">
                  {t("appearance.badgeSaved")}
                </span>
              ) : isSelected ? (
                <span className="inline-flex shrink-0 items-center rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-semibold text-primary">
                  {t("appearance.badgePreview")}
                </span>
              ) : null}
            </div>
            <p className="mt-1 text-xs/relaxed text-ink-secondary">
              {description}
            </p>
          </div>

          <span
            className={cn(
              "mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full border transition-colors",
              isSelected
                ? "border-primary bg-primary text-white"
                : "border-border-strong bg-surface text-transparent",
            )}
          >
            <Check className="size-3.5" aria-hidden="true" />
          </span>
        </div>

        {/* Palette swatch dots */}
        <div className="mt-auto flex items-center justify-between pt-1">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            {[
              theme.preview.primary,
              theme.preview.activePill,
              theme.preview.canvas,
              theme.preview.surface,
              theme.preview.inkPrimary,
            ].map((hex, index) => (
              <span
                key={`${theme.id}-swatch-${index}`}
                className="size-4 rounded-full border border-black/15"
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-ink-muted">
            {theme.mode === "dark" ? (
              <>
                <Moon className="size-3" aria-hidden="true" />
                {t("appearance.modeDark")}
              </>
            ) : (
              <>
                <Sun className="size-3" aria-hidden="true" />
                {t("appearance.modeLight")}
              </>
            )}
          </span>
        </div>
      </button>
    );
  };

  return (
    <div className="flex h-full flex-col md:block md:h-auto">
      <MobileTopBar
        title={t("appearance.title")}
        backHref="/pengaturan"
        backLabel={t("common.backToSettings")}
      />

      <section className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-4 py-4 md:max-w-6xl md:gap-6 md:overflow-visible md:p-0">
        <header className="hidden items-start justify-between gap-4 md:flex">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-ink-primary">
              {t("appearance.title")}
            </h2>
            <p className="mt-1 text-sm text-ink-secondary">
              {t("appearance.subtitle")}
            </p>
          </div>
          {hasUnsavedChanges ? (
            <div className="flex shrink-0 items-center gap-2">
              <Button
                variant="outlined"
                disabled={isSaving}
                onClick={clearPreview}
              >
                <RotateCcw className="size-4" aria-hidden="true" />
                {t("appearance.reset")}
              </Button>
              <Button variant="primary" disabled={isSaving} onClick={handleSave}>
                <Check className="size-4" aria-hidden="true" />
                {isSaving ? t("common.saving") : t("appearance.save")}
              </Button>
            </div>
          ) : null}
        </header>

        {/* Live Preview Unsaved Banner */}
        {hasUnsavedChanges ? (
          <div className="flex flex-col gap-3 rounded-2xl border-2 border-primary bg-primary-tint p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary text-white">
                <Palette className="size-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold text-ink-primary">
                  {t("appearance.unsavedTitle", {
                    themeName: getThemeLabel(activeTheme, language),
                  })}
                </p>
                <p className="mt-0.5 text-xs/relaxed text-ink-secondary">
                  {t("appearance.unsavedDesc")}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Button
                variant="outlined"
                disabled={isSaving}
                onClick={clearPreview}
                className="flex-1 sm:flex-initial"
              >
                <RotateCcw className="size-4" aria-hidden="true" />
                {t("appearance.reset")}
              </Button>
              <Button
                variant="primary"
                disabled={isSaving}
                onClick={handleSave}
                className="flex-1 sm:flex-initial"
              >
                <Check className="size-4" aria-hidden="true" />
                {isSaving ? t("common.saving") : t("appearance.save")}
              </Button>
            </div>
          </div>
        ) : null}

        <div
          role="radiogroup"
          aria-label={t("appearance.themeGroupAria")}
          className="flex flex-col gap-6"
        >
          {/* Light Themes */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <Sun className="size-4 text-primary" aria-hidden="true" />
              <h3 className="text-base font-bold text-ink-primary">
                {t("appearance.lightSectionTitle")}
              </h3>
            </div>
            <p className="-mt-2 text-xs text-ink-secondary">
              {t("appearance.lightSectionDesc")}
            </p>
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
              {lightThemes.map(renderThemeCard)}
            </div>
          </div>

          {/* Dark Themes */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <Moon className="size-4 text-primary" aria-hidden="true" />
              <h3 className="text-base font-bold text-ink-primary">
                {t("appearance.darkSectionTitle")}
              </h3>
            </div>
            <p className="-mt-2 text-xs text-ink-secondary">
              {t("appearance.darkSectionDesc")}
            </p>
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {darkThemes.map(renderThemeCard)}
            </div>
          </div>
        </div>

        {/* Receipt Paper Note */}
        <p className="rounded-xl border border-border-subtle bg-surface-subtle px-4 py-3 text-xs/relaxed text-ink-secondary">
          {t("appearance.receiptNote")}
        </p>
      </section>
    </div>
  );
}

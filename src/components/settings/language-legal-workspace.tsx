"use client";

import {
  Check,
  ExternalLink,
  FileText,
  Globe,
  Info,
  Scale,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { MobileTopBar } from "@/components/layout/mobile-top-bar";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/format";
import { useI18n } from "@/lib/i18n/i18n-provider";
import type { AppLanguage } from "@/lib/pos/types";
import { APP_VERSION_LABEL } from "@/lib/version";

export interface LanguageLegalWorkspaceProps {
  initialLanguage: AppLanguage;
}

export function LanguageLegalWorkspace({
  initialLanguage,
}: LanguageLegalWorkspaceProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const { language, setLanguage, t } = useI18n();

  const [savedLanguage, setSavedLanguage] =
    useState<AppLanguage>(initialLanguage);
  const [isSaving, setIsSaving] = useState(false);

  const handleSelectLanguage = async (next: AppLanguage) => {
    if (next === savedLanguage || isSaving) return;

    const prev = language;
    setLanguage(next);
    setIsSaving(true);

    try {
      const res = await fetch("/api/store/language", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ language: next }),
      });

      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        setLanguage(prev);
        showToast(body?.error ?? t("languageLegal.saveError"), "error");
        return;
      }

      setSavedLanguage(next);
      showToast(
        next === "EN"
          ? t("languageLegal.saveSuccessEn")
          : t("languageLegal.saveSuccessId"),
        "success",
      );
      router.refresh();
    } catch {
      setLanguage(prev);
      showToast(t("common.networkError"), "error");
    } finally {
      setIsSaving(false);
    }
  };

  const languageOptions: Array<{
    value: AppLanguage;
    title: string;
    description: string;
  }> = [
    {
      value: "ID",
      title: t("languageLegal.optionIdTitle"),
      description: t("languageLegal.optionIdDesc"),
    },
    {
      value: "EN",
      title: t("languageLegal.optionEnTitle"),
      description: t("languageLegal.optionEnDesc"),
    },
  ];

  const legalLinks = [
    {
      href: "/legal/eula",
      title: t("languageLegal.tabEula"),
      description: t("languageLegal.eulaDesc"),
      icon: FileText,
    },
    {
      href: "/legal/agplv3",
      title: t("languageLegal.tabAgpl"),
      description: t("languageLegal.agplDesc"),
      icon: Scale,
    },
  ];

  return (
    <div className="flex h-full flex-col md:block md:h-auto">
      <MobileTopBar
        title={t("languageLegal.title")}
        backHref="/pengaturan"
        backLabel={t("common.backToSettings")}
      />

      <section className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-4 md:max-w-6xl md:gap-6 md:overflow-visible md:p-0">
        <header className="hidden md:block">
          <h2 className="text-2xl font-bold tracking-tight text-ink-primary">
            {t("languageLegal.title")}
          </h2>
          <p className="mt-1 text-sm text-ink-secondary">
            {t("languageLegal.subtitle")}
          </p>
        </header>

        {/* Top Row: Language Selector + About App */}
        <div className="grid grid-cols-1 gap-4 md:gap-6 lg:grid-cols-2">
          {/* Language Selector Card */}
          <div className="flex flex-col gap-4 rounded-2xl border border-border-subtle bg-surface p-4 md:p-6">
            <div className="flex items-start gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-active-pill text-primary">
                <Globe className="size-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h3 className="text-base font-bold text-ink-primary">
                  {t("languageLegal.languageCardTitle")}
                </h3>
                <p className="mt-0.5 text-xs/relaxed text-ink-secondary">
                  {t("languageLegal.languageCardDesc")}
                </p>
              </div>
            </div>

            <div
              role="radiogroup"
              aria-label={t("languageLegal.languageAria")}
              className="flex flex-col gap-2.5"
            >
              {languageOptions.map((option) => {
                const selected = language === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    disabled={isSaving}
                    onClick={() => handleSelectLanguage(option.value)}
                    className={cn(
                      "flex min-h-14 cursor-pointer items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-70",
                      selected
                        ? "border-2 border-primary bg-primary-tint"
                        : "border-border-subtle bg-surface hover:border-border-strong hover:bg-surface-subtle",
                    )}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink-primary">
                        {option.title}
                      </p>
                      <p className="mt-0.5 text-xs text-ink-secondary">
                        {option.description}
                      </p>
                    </div>
                    {selected ? (
                      <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-white">
                        <Check className="size-3.5" aria-hidden="true" />
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>

          {/* About App Card */}
          <div className="flex flex-col justify-between gap-4 rounded-2xl border border-border-subtle bg-surface p-4 md:p-6">
            <div className="flex flex-col gap-3">
              <div className="flex items-start gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-surface-tonal text-ink-secondary">
                  <Info className="size-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h3 className="text-base font-bold text-ink-primary">
                    {t("languageLegal.aboutTitle")}
                  </h3>
                  <p className="mt-0.5 text-sm font-semibold text-primary">
                    {t("languageLegal.aboutSubtitle", {
                      version: APP_VERSION_LABEL,
                    })}
                  </p>
                </div>
              </div>

              <p className="text-sm/relaxed text-ink-secondary">
                {t("languageLegal.aboutDesc")}
              </p>
            </div>

            <div className="rounded-xl border border-border-subtle bg-surface-subtle px-4 py-3 text-xs font-medium text-ink-secondary">
              {t("languageLegal.aboutSubtitle", { version: APP_VERSION_LABEL })}{" "}
              • {t("languageLegal.aboutMeta")}
            </div>
          </div>
        </div>

        {/* Bottom Card: Separate New-Tab Legal Document Buttons */}
        <div className="flex flex-col gap-4 rounded-2xl border border-border-subtle bg-surface p-4 md:p-6">
          <div>
            <h3 className="text-base font-bold text-ink-primary">
              {t("languageLegal.legalCardTitle")}
            </h3>
            <p className="mt-0.5 text-xs/relaxed text-ink-secondary">
              {t("languageLegal.legalCardDesc")}
            </p>
          </div>

          <div
            aria-label={t("languageLegal.legalTabsAria")}
            className="grid grid-cols-1 gap-3 sm:grid-cols-2"
          >
            {legalLinks.map(({ href, title, description, icon: Icon }) => (
              <a
                key={href}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex min-h-16 items-start gap-3.5 rounded-xl border border-border-subtle bg-surface-subtle p-4 transition-colors hover:border-primary/40 hover:bg-primary-tint focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-surface text-primary shadow-xs">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-ink-primary group-hover:text-primary">
                    {title}
                  </p>
                  <p className="mt-0.5 text-xs/relaxed text-ink-secondary">
                    {description}
                  </p>
                </div>
                <ExternalLink
                  className="mt-1 size-4 shrink-0 text-ink-muted transition-colors group-hover:text-primary"
                  aria-label={t("languageLegal.openNewTab")}
                />
              </a>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

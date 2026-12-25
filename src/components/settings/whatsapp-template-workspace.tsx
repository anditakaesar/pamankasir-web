"use client";

import { Check, Copy, Info, Loader2, MessageCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { MobileActionBar } from "@/components/layout/mobile-action-bar";
import { MobileTopBar } from "@/components/layout/mobile-top-bar";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/format";
import { useI18n } from "@/lib/i18n/i18n-provider";
import type { WhatsappChannel } from "@/lib/pos/types";
import { formatOrderForWhatsApp } from "@/lib/pos/whatsapp-formatter";
import {
  MAX_WHATSAPP_TEMPLATE_LEN,
  updateStoreWhatsappSchema,
} from "@/lib/settings/schemas";
import type { StoreWhatsappDto } from "@/lib/settings/types";

const SAMPLE_WHATSAPP_TIMESTAMP = "2026-12-06T02:22:00.000Z"; // 09:22 WIB

const CHANNEL_OPTIONS: Array<{
  value: WhatsappChannel;
  title: string;
  description: string;
  icon: typeof MessageCircle;
}> = [
  {
    value: "WA_WEB",
    title: "WhatsApp Web (wa.me)",
    description:
      "Membuka tab baru ke wa.me dengan pesan pesanan yang sudah terisi otomatis.",
    icon: MessageCircle,
  },
  {
    value: "CLIPBOARD",
    title: "Salin ke Clipboard",
    description:
      "Menyalin ringkasan pesanan ke clipboard agar mudah ditempel di aplikasi chat apa pun.",
    icon: Copy,
  },
];

export interface WhatsappTemplateWorkspaceProps {
  initialSettings: StoreWhatsappDto;
}

export function WhatsappTemplateWorkspace({
  initialSettings,
}: WhatsappTemplateWorkspaceProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const { t, language } = useI18n();

  const [savedSettings, setSavedSettings] =
    useState<StoreWhatsappDto>(initialSettings);
  const [channel, setChannel] = useState<WhatsappChannel>(
    initialSettings.whatsappChannel,
  );
  const [template, setTemplate] = useState<string>(
    initialSettings.whatsappTemplate,
  );
  const [templateError, setTemplateError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const isDirty =
    channel !== savedSettings.whatsappChannel ||
    template !== savedSettings.whatsappTemplate;

  const previewText = useMemo(
    () =>
      formatOrderForWhatsApp({
        store: {
          name: savedSettings.name,
          address: savedSettings.address,
          phone: savedSettings.phone,
        },
        isSettled: false,
        createdAt: SAMPLE_WHATSAPP_TIMESTAMP,
        customerName: "Andita",
        orderNote: "Es sedikit",
        items: [
          {
            qty: 2,
            name: "Kopi Susu Gula Aren",
            variantSummary: "Large • Less Sugar",
            lineTotalIdr: 68000,
          },
        ],
        subtotalIdr: 68000,
        discountIdr: 3000,
        appliedCharges: [
          {
            name: "Ongkir",
            pricingType: "OPEN",
            rateOrValue: 15000,
            amountIdr: 15000,
          },
        ],
        grandTotalIdr: 80000,
        template,
        language,
      }),
    [
      savedSettings.name,
      savedSettings.address,
      savedSettings.phone,
      template,
      language,
    ],
  );

  const handleReset = () => {
    setChannel(savedSettings.whatsappChannel);
    setTemplate(savedSettings.whatsappTemplate);
    setTemplateError(null);
    setFormError(null);
  };

  const handleSave = async () => {
    setTemplateError(null);
    setFormError(null);

    const parsed = updateStoreWhatsappSchema.safeParse({
      whatsappChannel: channel,
      whatsappTemplate: template,
    });
    if (!parsed.success) {
      const msg =
        parsed.error.issues[0]?.message ?? "Pengaturan WhatsApp tidak valid.";
      setTemplateError(msg);
      return;
    }

    setIsSaving(true);
    try {
      const res = await fetch("/api/store/whatsapp", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });

      const data = (await res.json().catch(() => null)) as
        (StoreWhatsappDto & { error?: string }) | null;

      if (!res.ok || !data || data.error) {
        setFormError(data?.error ?? t("whatsapp.saveError"));
        return;
      }

      setSavedSettings(data);
      setChannel(data.whatsappChannel);
      setTemplate(data.whatsappTemplate);
      showToast(t("whatsapp.saveSuccess"), "success");
      router.refresh();
    } catch {
      setFormError(t("common.networkError"));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="flex h-full flex-col md:block md:h-auto">
      <MobileTopBar
        title={t("whatsapp.title")}
        backHref="/pengaturan"
        backLabel={t("common.backToSettings")}
      />

      <section className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-4 md:max-w-6xl md:gap-6 md:overflow-visible md:p-0">
        <header className="hidden md:block">
          <h2 className="text-2xl font-bold tracking-tight text-ink-primary">
            {t("whatsapp.title")}
          </h2>
          <p className="mt-1 text-sm text-ink-secondary">
            {t("whatsapp.subtitle")}
          </p>
        </header>

        <div className="grid grid-cols-1 items-start gap-4 md:gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
          {/* Left Configuration Card */}
          <div className="flex flex-col gap-6 rounded-2xl border border-border-subtle bg-surface p-4 md:p-6">
            {/* Channel Selector */}
            <div className="flex flex-col gap-3">
              <div>
                <h3 className="text-sm font-semibold text-ink-primary">
                  {t("whatsapp.channelTitle")}
                </h3>
                <p className="mt-0.5 text-xs text-ink-secondary">
                  {t("whatsapp.channelDesc")}
                </p>
              </div>

              <div
                role="radiogroup"
                aria-label={t("whatsapp.channelAria")}
                className="grid grid-cols-1 gap-3 sm:grid-cols-2"
              >
                {CHANNEL_OPTIONS.map((option) => {
                  const Icon = option.icon;
                  const selected = channel === option.value;
                  const title =
                    option.value === "WA_WEB"
                      ? t("whatsapp.channelWebTitle")
                      : t("whatsapp.channelClipboardTitle");
                  const description =
                    option.value === "WA_WEB"
                      ? t("whatsapp.channelWebDesc")
                      : t("whatsapp.channelClipboardDesc");
                  return (
                    <button
                      key={option.value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      disabled={isSaving}
                      onClick={() => setChannel(option.value)}
                      className={cn(
                        "flex min-h-[88px] cursor-pointer flex-col gap-2 rounded-2xl border p-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60",
                        selected
                          ? "border-2 border-primary bg-primary-tint"
                          : "border-border-subtle bg-surface hover:border-border-strong hover:bg-surface-subtle",
                      )}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span
                          className={cn(
                            "flex size-9 shrink-0 items-center justify-center rounded-xl",
                            selected
                              ? "bg-active-pill text-primary"
                              : "bg-surface-tonal text-ink-secondary",
                          )}
                        >
                          <Icon className="size-4" aria-hidden="true" />
                        </span>
                        {selected ? (
                          <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-white">
                            <Check className="size-3.5" aria-hidden="true" />
                          </span>
                        ) : null}
                      </div>

                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-ink-primary">
                          {title}
                        </p>
                        <p className="mt-0.5 text-xs/relaxed text-ink-secondary">
                          {description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Template Editor */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="whatsapp-template"
                  className="text-sm font-semibold text-ink-primary"
                >
                  {t("whatsapp.templateLabel")}
                </label>
                <span className="text-xs text-ink-muted tabular-nums">
                  {template.length}/{MAX_WHATSAPP_TEMPLATE_LEN}
                </span>
              </div>
              <textarea
                id="whatsapp-template"
                rows={5}
                value={template}
                maxLength={MAX_WHATSAPP_TEMPLATE_LEN}
                disabled={isSaving}
                onChange={(e) => {
                  setTemplate(e.target.value);
                  if (templateError) setTemplateError(null);
                }}
                placeholder={t("whatsapp.templatePlaceholder")}
                aria-invalid={templateError ? true : undefined}
                aria-describedby={
                  templateError ? "whatsapp-template-error" : undefined
                }
                className={cn(
                  "min-h-[132px] w-full resize-y rounded-xl border bg-surface px-3 py-2.5 text-base text-ink-primary transition-colors placeholder:text-ink-muted focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none disabled:cursor-not-allowed disabled:bg-surface-tonal disabled:opacity-60 md:text-sm",
                  templateError
                    ? "border-danger focus:border-danger focus:ring-danger/20"
                    : "border-border-strong",
                )}
              />
              {templateError ? (
                <p
                  id="whatsapp-template-error"
                  className="text-xs font-medium text-danger"
                >
                  {templateError}
                </p>
              ) : null}
            </div>

            {/* Info Tip */}
            <div className="flex items-start gap-2.5 rounded-xl border border-primary/15 bg-primary-container/35 px-3.5 py-3 text-xs text-primary md:px-4 md:text-sm">
              <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <p className="leading-relaxed">{t("whatsapp.tip")}</p>
            </div>

            {formError ? (
              <div
                role="alert"
                className="rounded-xl border border-danger/25 bg-danger-bg px-4 py-3 text-sm font-medium text-danger"
              >
                {formError}
              </div>
            ) : null}

            {/* Desktop Action Footer */}
            <div className="hidden items-center justify-end gap-2.5 border-t border-border-subtle pt-5 md:flex">
              <Button
                variant="outlined"
                onClick={handleReset}
                disabled={!isDirty || isSaving}
                className="rounded-full px-6"
              >
                {t("common.cancel")}
              </Button>
              <Button
                variant="primary"
                onClick={handleSave}
                disabled={isSaving}
                className="rounded-full px-7"
              >
                {isSaving ? (
                  <>
                    <Loader2
                      className="size-4 animate-spin"
                      aria-hidden="true"
                    />
                    {t("common.saving")}
                  </>
                ) : (
                  t("whatsapp.save")
                )}
              </Button>
            </div>
          </div>

          {/* Right Live WhatsApp Bubble Preview */}
          <div className="rounded-2xl border border-border-subtle bg-surface p-4 md:p-5">
            <p className="text-[11px] font-bold tracking-wider text-ink-secondary uppercase">
              {t("whatsapp.previewTitle")}
            </p>
            <div className="mt-3 rounded-xl bg-[#efeae2] p-3.5 md:p-4">
              <div className="ml-auto max-w-[92%] rounded-2xl rounded-tr-sm bg-[#dcf8c6] px-3.5 py-2.5 text-[#111b21] shadow-xs">
                <pre className="font-sans text-[13px]/relaxed break-words whitespace-pre-wrap">
                  {previewText}
                </pre>
                <p className="mt-1 text-right text-[10px] text-[#54656f] tabular-nums">
                  09:22
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <MobileActionBar className="flex items-center gap-2.5">
        <Button
          variant="outlined"
          size="lg"
          onClick={handleReset}
          disabled={!isDirty || isSaving}
          className="flex-1 rounded-full"
        >
          {t("common.cancel")}
        </Button>
        <Button
          variant="primary"
          size="lg"
          onClick={handleSave}
          disabled={isSaving}
          className="flex-1 rounded-full"
        >
          {isSaving ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              {t("common.saving")}
            </>
          ) : (
            t("whatsapp.save")
          )}
        </Button>
      </MobileActionBar>
    </div>
  );
}

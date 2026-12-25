"use client";

import { Info, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { MobileActionBar } from "@/components/layout/mobile-action-bar";
import { MobileTopBar } from "@/components/layout/mobile-top-bar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/format";
import { useI18n } from "@/lib/i18n/i18n-provider";
import {
  formatThermalReceipt,
  type ReceiptTextLine,
} from "@/lib/pos/receipt-formatter";
import { updateStoreProfileSchema } from "@/lib/settings/schemas";
import type { StoreProfileDto } from "@/lib/settings/types";

const SAMPLE_RECEIPT_TIMESTAMP = "2026-12-23T09:41:00+07:00";

function renderPreviewLines(lines: ReceiptTextLine[], keyPrefix: string) {
  return lines.map((line, idx) => (
    <div
      key={`${keyPrefix}-${idx}`}
      className={cn(
        "whitespace-pre",
        line.tone === "bold" && "font-bold",
        line.tone === "muted" ? "text-ink-secondary" : "text-[#111827]",
      )}
    >
      {line.text || " "}
    </div>
  ));
}

export interface StoreProfileWorkspaceProps {
  initialProfile: StoreProfileDto;
}

export function StoreProfileWorkspace({
  initialProfile,
}: StoreProfileWorkspaceProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const { t, language } = useI18n();

  const [savedProfile, setSavedProfile] =
    useState<StoreProfileDto>(initialProfile);
  const [name, setName] = useState(initialProfile.name);
  const [address, setAddress] = useState(initialProfile.address);
  const [phone, setPhone] = useState(initialProfile.phone);

  const [fieldErrors, setFieldErrors] = useState<{
    name?: string;
    address?: string;
    phone?: string;
  }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const isDirty =
    name !== savedProfile.name ||
    address !== savedProfile.address ||
    phone !== savedProfile.phone;

  const receiptPreview = useMemo(
    () =>
      formatThermalReceipt({
        store: {
          name: name.trim() || "Paman Kasir",
          address: address.trim(),
          phone: phone.trim(),
        },
        isSettled: true,
        orderNumber: "#ORD-019",
        createdAt: SAMPLE_RECEIPT_TIMESTAMP,
        orderType: "DINE_IN",
        customerName: "Alex - Meja 4",
        items: [
          {
            qty: 2,
            name: "Iced Oat Latte",
            lineTotalIdr: 70000,
          },
        ],
        subtotalIdr: 70000,
        discountIdr: 0,
        appliedCharges: [],
        grandTotalIdr: 70000,
        paymentMethod: "QRIS",
        language,
      }),
    [name, address, phone, language],
  );

  const handleReset = () => {
    setName(savedProfile.name);
    setAddress(savedProfile.address);
    setPhone(savedProfile.phone);
    setFieldErrors({});
    setFormError(null);
  };

  const handleSave = async () => {
    setFieldErrors({});
    setFormError(null);

    const parsed = updateStoreProfileSchema.safeParse({
      name,
      address,
      phone,
    });
    if (!parsed.success) {
      const nextErrors: typeof fieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (key === "name" || key === "address" || key === "phone") {
          nextErrors[key] = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      return;
    }

    setIsSaving(true);
    try {
      const res = await fetch("/api/store/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });

      const data = (await res.json().catch(() => null)) as
        (StoreProfileDto & { error?: string }) | null;

      if (!res.ok || !data || data.error) {
        setFormError(data?.error ?? t("storeProfile.saveError"));
        return;
      }

      setSavedProfile(data);
      setName(data.name);
      setAddress(data.address);
      setPhone(data.phone);
      showToast(t("storeProfile.saveSuccess"), "success");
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
        title={t("storeProfile.title")}
        backHref="/pengaturan"
        backLabel={t("common.backToSettings")}
      />

      <section className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-4 md:max-w-6xl md:gap-6 md:overflow-visible md:p-0">
        <header className="hidden md:block">
          <h2 className="text-2xl font-bold tracking-tight text-ink-primary">
            {t("storeProfile.title")}
          </h2>
          <p className="mt-1 text-sm text-ink-secondary">
            {t("storeProfile.subtitle")}
          </p>
        </header>

        {/* Mobile Info Banner (M17) */}
        <div className="flex items-start gap-2.5 rounded-xl border border-primary/15 bg-primary-container/40 px-3.5 py-3 text-xs font-medium text-on-primary-container md:hidden">
          <Info
            className="mt-0.5 size-4 shrink-0 text-primary"
            aria-hidden="true"
          />
          <p className="leading-relaxed">{t("storeProfile.mobileTip")}</p>
        </div>

        <div className="grid grid-cols-1 items-start gap-4 md:gap-6 xl:grid-cols-[minmax(0,1fr)_344px]">
          {/* Left Form Card */}
          <div className="flex flex-col gap-6 rounded-2xl border border-border-subtle bg-surface p-4 md:p-6">
            <div className="flex flex-col gap-5">
              <Input
                id="store-name"
                label={t("storeProfile.nameLabel")}
                placeholder={t("storeProfile.namePlaceholder")}
                value={name}
                onChange={(e) => setName(e.target.value)}
                error={fieldErrors.name}
                maxLength={100}
                disabled={isSaving}
              />

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="store-address"
                  className="text-sm font-medium text-ink-primary"
                >
                  {t("storeProfile.addressLabel")}
                </label>
                <textarea
                  id="store-address"
                  rows={3}
                  placeholder={t("storeProfile.addressPlaceholder")}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  aria-invalid={fieldErrors.address ? true : undefined}
                  aria-describedby={
                    fieldErrors.address ? "store-address-error" : undefined
                  }
                  maxLength={300}
                  disabled={isSaving}
                  className={cn(
                    "min-h-[96px] w-full resize-none rounded-xl border bg-surface px-3 py-2.5 text-base text-ink-primary transition-colors placeholder:text-ink-muted focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none disabled:cursor-not-allowed disabled:bg-surface-tonal disabled:opacity-60 md:text-sm",
                    fieldErrors.address
                      ? "border-danger focus:border-danger focus:ring-danger/20"
                      : "border-border-strong",
                  )}
                />
                {fieldErrors.address ? (
                  <p
                    id="store-address-error"
                    className="text-xs font-medium text-danger"
                  >
                    {fieldErrors.address}
                  </p>
                ) : null}
              </div>

              <Input
                id="store-phone"
                label={t("storeProfile.phoneLabel")}
                type="tel"
                placeholder={t("storeProfile.phonePlaceholder")}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                error={fieldErrors.phone}
                maxLength={30}
                disabled={isSaving}
              />

              <div className="hidden items-start gap-3 rounded-xl border border-primary/15 bg-primary-container/35 px-4 py-3 text-sm text-primary md:flex">
                <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <p className="leading-relaxed">
                  {t("storeProfile.desktopTip")}
                </p>
              </div>

              {formError ? (
                <div
                  role="alert"
                  className="rounded-xl border border-danger/25 bg-danger-bg px-4 py-3 text-sm font-medium text-danger"
                >
                  {formError}
                </div>
              ) : null}
            </div>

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
                  t("storeProfile.save")
                )}
              </Button>
            </div>
          </div>

          {/* Right Live Preview Column */}
          <div className="flex flex-col gap-5">
            {/* Pratinjau Header Kasir (md+) */}
            <div className="hidden rounded-2xl border border-border-subtle bg-surface p-5 md:block">
              <p className="text-[11px] font-bold tracking-wider text-ink-secondary uppercase">
                {t("storeProfile.previewHeader")}
              </p>
              <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-border-subtle bg-surface-subtle px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-ink-primary">
                    {name.trim() || "Paman Kasir"}
                  </p>
                  <p className="text-xs font-medium text-primary">
                    {t("pos.headerSubtitle")}
                  </p>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border-subtle bg-surface px-2.5 py-1 text-xs font-medium text-ink-primary">
                  <span
                    className="size-2 rounded-full bg-success"
                    aria-hidden="true"
                  />
                  {t("common.active")}
                </span>
              </div>
            </div>

            {/* Pratinjau Header Struk 58mm */}
            <div className="rounded-2xl border border-border-subtle bg-surface p-4 md:p-5">
              <p className="text-[11px] font-bold tracking-wider text-ink-secondary uppercase">
                {t("storeProfile.previewReceipt")}
              </p>
              <div className="mt-3 flex justify-center rounded-xl bg-surface-tonal px-3 py-5">
                <div
                  aria-label={t("storeProfile.previewReceipt")}
                  className="w-[248px] rounded-sm border border-border-subtle bg-white px-4 py-4 font-mono text-[10.5px] leading-[1.45] text-[#111827] shadow-xs"
                >
                  {renderPreviewLines(receiptPreview.headerLines, "hdr")}
                  {renderPreviewLines(receiptPreview.statusLines, "sts")}
                  {renderPreviewLines(receiptPreview.metaLines, "meta")}
                  {renderPreviewLines(receiptPreview.itemLines, "itm")}
                  {renderPreviewLines(receiptPreview.totalLines, "tot")}
                  {renderPreviewLines(receiptPreview.footerLines, "ftr")}
                </div>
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
            t("storeProfile.save")
          )}
        </Button>
      </MobileActionBar>
    </div>
  );
}

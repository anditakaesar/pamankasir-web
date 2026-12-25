"use client";

import { Building2, Pencil, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SearchInput } from "@/components/ui/search-input";
import { SlideOverDrawer } from "@/components/ui/slide-over-drawer";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/ui/toast";
import type { AdminStoreDto } from "@/lib/admin/queries";
import { cn } from "@/lib/format";
import { useI18n } from "@/lib/i18n/i18n-provider";

export interface StoresWorkspaceProps {
  initialStores: AdminStoreDto[];
}

export function StoresWorkspace({ initialStores }: StoresWorkspaceProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const { t } = useI18n();

  const [stores, setStores] = useState<AdminStoreDto[]>(initialStores);
  const [search, setSearch] = useState("");
  const [pendingToggleIds, setPendingToggleIds] = useState<Set<string>>(
    () => new Set(),
  );

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState<"create" | "edit">("create");
  const [editingStore, setEditingStore] = useState<AdminStoreDto | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [ownerPassword, setOwnerPassword] = useState("");

  const filteredStores = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return stores;
    return stores.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.address.toLowerCase().includes(q) ||
        s.phone.toLowerCase().includes(q),
    );
  }, [stores, search]);

  const openCreateDrawer = () => {
    setDrawerMode("create");
    setEditingStore(null);
    setName("");
    setAddress("");
    setPhone("");
    setOwnerName("");
    setOwnerEmail("");
    setOwnerPassword("");
    setFormError(null);
    setDrawerOpen(true);
  };

  const openEditDrawer = (store: AdminStoreDto) => {
    setDrawerMode("edit");
    setEditingStore(store);
    setName(store.name);
    setAddress(store.address);
    setPhone(store.phone);
    setFormError(null);
    setDrawerOpen(true);
  };

  const handleToggleActive = async (
    store: AdminStoreDto,
    nextActive: boolean,
  ) => {
    if (pendingToggleIds.has(store.id)) return;

    setStores((prev) =>
      prev.map((row) =>
        row.id === store.id ? { ...row, isActive: nextActive } : row,
      ),
    );
    setPendingToggleIds((prev) => new Set(prev).add(store.id));

    try {
      const res = await fetch(`/api/admin/stores/${store.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: nextActive }),
      });
      const data = (await res.json().catch(() => null)) as
        (AdminStoreDto & { error?: string }) | null;

      if (!res.ok || !data || data.error) {
        setStores((prev) =>
          prev.map((row) =>
            row.id === store.id ? { ...row, isActive: store.isActive } : row,
          ),
        );
        showToast(data?.error ?? t("common.networkError"), "error");
        return;
      }

      setStores((prev) => prev.map((row) => (row.id === data.id ? data : row)));
      showToast(
        nextActive ? t("admin.storeReactivated") : t("admin.storeSuspended"),
        "success",
      );
      router.refresh();
    } catch {
      setStores((prev) =>
        prev.map((row) =>
          row.id === store.id ? { ...row, isActive: store.isActive } : row,
        ),
      );
      showToast(t("common.networkError"), "error");
    } finally {
      setPendingToggleIds((prev) => {
        const next = new Set(prev);
        next.delete(store.id);
        return next;
      });
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setFormError(null);
    setIsSubmitting(true);

    try {
      const isEdit = drawerMode === "edit" && editingStore !== null;
      const url = isEdit
        ? `/api/admin/stores/${editingStore.id}`
        : "/api/admin/stores";
      const method = isEdit ? "PATCH" : "POST";
      const payload = isEdit
        ? { name, address, phone }
        : { name, address, phone, ownerName, ownerEmail, ownerPassword };

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json().catch(() => null)) as
        (AdminStoreDto & { error?: string }) | null;

      if (!res.ok || !data || data.error) {
        setFormError(data?.error ?? t("common.networkError"));
        return;
      }

      setStores((prev) =>
        isEdit
          ? prev.map((row) => (row.id === data.id ? data : row))
          : [data, ...prev],
      );
      setDrawerOpen(false);
      showToast(
        isEdit ? t("admin.storeSaved") : t("admin.storeCreated"),
        "success",
      );
      router.refresh();
    } catch {
      setFormError(t("common.networkError"));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-5 p-4 md:p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-bold tracking-tight text-ink-primary md:text-2xl">
            {t("admin.storesTitle")}
          </h1>
          <p className="mt-0.5 text-sm text-ink-secondary">
            {t("admin.storesSubtitle")}
          </p>
        </div>

        <Button
          variant="primary"
          onClick={openCreateDrawer}
          className="rounded-full px-5"
        >
          <Plus className="size-4" aria-hidden="true" />
          <span>{t("admin.createStore")}</span>
        </Button>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder={t("common.search")}
          className="w-full sm:max-w-xs"
        />
        <p className="text-xs font-medium text-ink-secondary tabular-nums">
          {filteredStores.length} / {stores.length}
        </p>
      </div>

      {filteredStores.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-border-subtle bg-surface px-6 py-16 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-surface-tonal text-ink-muted">
            <Building2 className="size-6" aria-hidden="true" />
          </span>
          <p className="mt-4 text-sm font-medium text-ink-secondary">
            {t("admin.emptyStores")}
          </p>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {filteredStores.map((store) => {
            const isToggling = pendingToggleIds.has(store.id);
            return (
              <article
                key={store.id}
                className={cn(
                  "flex flex-col justify-between gap-4 rounded-2xl border border-border-subtle bg-surface p-5 transition-opacity",
                  !store.isActive && "opacity-75",
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="truncate text-base font-bold text-ink-primary">
                        {store.name}
                      </h2>
                      <Badge variant={store.isActive ? "success" : "danger"}>
                        {store.isActive
                          ? t("common.active")
                          : t("rbac.suspended")}
                      </Badge>
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs text-ink-secondary">
                      {store.address || "—"}
                    </p>
                    {store.phone ? (
                      <p className="mt-0.5 text-xs text-ink-muted">
                        {store.phone}
                      </p>
                    ) : null}
                  </div>

                  <button
                    type="button"
                    onClick={() => openEditDrawer(store)}
                    aria-label={`${t("common.edit")} ${store.name}`}
                    className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-surface-subtle text-ink-secondary transition-colors hover:bg-active-pill hover:text-on-primary-container"
                  >
                    <Pencil className="size-4" aria-hidden="true" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-3">
                  <div className="flex flex-wrap gap-1.5 text-xs text-ink-secondary">
                    <Badge variant="neutral">
                      {t("rbac.membersCount", { count: store.memberCount })}
                    </Badge>
                    <Badge variant="primary">
                      {t("admin.storeActiveCount", {
                        count: store.activeOwnerCount,
                      })}
                    </Badge>
                    <Badge variant="neutral">
                      {t("rbac.rolesCount", { count: store.roleCount })}
                    </Badge>
                  </div>

                  <Switch
                    checked={store.isActive}
                    onCheckedChange={(checked) =>
                      handleToggleActive(store, checked)
                    }
                    disabled={isToggling}
                    aria-label={`${t("admin.storeStatus")} ${store.name}`}
                  />
                </div>
              </article>
            );
          })}
        </div>
      )}

      <SlideOverDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={
          drawerMode === "edit" ? t("admin.editStore") : t("admin.createStore")
        }
        footer={
          <>
            <Button
              variant="outlined"
              onClick={() => setDrawerOpen(false)}
              disabled={isSubmitting}
            >
              {t("common.cancel")}
            </Button>
            <Button
              type="submit"
              form="admin-store-form"
              disabled={isSubmitting}
            >
              {isSubmitting ? t("common.saving") : t("common.save")}
            </Button>
          </>
        }
      >
        <form
          id="admin-store-form"
          onSubmit={handleSubmit}
          className="flex flex-col gap-4"
        >
          {formError ? (
            <div
              role="alert"
              className="rounded-xl border border-danger/25 bg-danger-bg px-3.5 py-2.5 text-sm font-medium text-danger"
            >
              {formError}
            </div>
          ) : null}

          <Input
            id="store-name"
            label={t("admin.storeName")}
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            minLength={2}
            maxLength={100}
            disabled={isSubmitting}
          />

          <Input
            id="store-address"
            label={t("admin.storeAddress")}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            maxLength={240}
            disabled={isSubmitting}
          />

          <Input
            id="store-phone"
            label={t("admin.storePhone")}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            maxLength={40}
            disabled={isSubmitting}
          />

          {drawerMode === "create" ? (
            <div className="mt-2 flex flex-col gap-4 border-t border-border-subtle pt-4">
              <p className="text-xs font-bold tracking-wide text-ink-secondary uppercase">
                {t("admin.initialOwnerSection")}
              </p>

              <Input
                id="owner-name"
                label={t("admin.ownerName")}
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                required
                minLength={2}
                maxLength={100}
                disabled={isSubmitting}
              />

              <Input
                id="owner-email"
                type="email"
                label={t("admin.ownerEmail")}
                value={ownerEmail}
                onChange={(e) => setOwnerEmail(e.target.value)}
                required
                maxLength={254}
                disabled={isSubmitting}
              />

              <Input
                id="owner-password"
                type="password"
                label={t("admin.ownerPassword")}
                hint={t("members.passwordHint")}
                value={ownerPassword}
                onChange={(e) => setOwnerPassword(e.target.value)}
                required
                minLength={8}
                maxLength={128}
                disabled={isSubmitting}
              />
            </div>
          ) : null}
        </form>
      </SlideOverDrawer>
    </div>
  );
}

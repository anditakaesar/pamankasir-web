"use client";

import { Pencil, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import { PermissionMatrixField } from "@/components/rbac/permission-matrix-field";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { SlideOverDrawer } from "@/components/ui/slide-over-drawer";
import { useToast } from "@/components/ui/toast";
import type { AdminRoleDto } from "@/lib/admin/queries";
import { useI18n } from "@/lib/i18n/i18n-provider";
import type { PermissionCode } from "@/lib/rbac/permissions";

export interface AdminRolesWorkspaceProps {
  initialRoles: AdminRoleDto[];
  stores: Array<{ id: string; name: string }>;
}

export function AdminRolesWorkspace({
  initialRoles,
  stores,
}: AdminRolesWorkspaceProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const { t } = useI18n();

  const [roles, setRoles] = useState<AdminRoleDto[]>(initialRoles);
  const [filterStoreId, setFilterStoreId] = useState<string>(
    stores[0]?.id ?? "ALL",
  );

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState<"create" | "edit">("create");
  const [editingRole, setEditingRole] = useState<AdminRoleDto | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);

  const [storeId, setStoreId] = useState(stores[0]?.id ?? "");
  const [name, setName] = useState("");
  const [permissionCodes, setPermissionCodes] = useState<PermissionCode[]>([]);

  const filteredRoles = useMemo(() => {
    if (filterStoreId === "ALL") return roles;
    return roles.filter((r) => r.storeId === filterStoreId);
  }, [roles, filterStoreId]);

  const openCreateDrawer = () => {
    setDrawerMode("create");
    setEditingRole(null);
    setStoreId(filterStoreId !== "ALL" ? filterStoreId : (stores[0]?.id ?? ""));
    setName("");
    setPermissionCodes(["pos:access", "orders:read"]);
    setFormError(null);
    setDrawerOpen(true);
  };

  const openEditDrawer = (role: AdminRoleDto) => {
    setDrawerMode("edit");
    setEditingRole(role);
    setStoreId(role.storeId);
    setName(role.name);
    setPermissionCodes(role.permissionCodes);
    setFormError(null);
    setDrawerOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setFormError(null);
    setIsSubmitting(true);

    try {
      const isEdit = drawerMode === "edit" && editingRole !== null;
      const url = isEdit
        ? `/api/admin/roles/${editingRole.id}`
        : "/api/admin/roles";
      const method = isEdit ? "PATCH" : "POST";
      const payload = isEdit
        ? { name, permissionCodes }
        : { storeId, name, permissionCodes };

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json().catch(() => null)) as
        (AdminRoleDto & { error?: string }) | null;

      if (!res.ok || !data || data.error) {
        setFormError(data?.error ?? t("common.networkError"));
        return;
      }

      setRoles((prev) =>
        isEdit
          ? prev.map((row) => (row.id === data.id ? data : row))
          : [...prev, data],
      );
      setDrawerOpen(false);
      showToast(t("admin.roleSaved"), "success");
      router.refresh();
    } catch {
      setFormError(t("common.networkError"));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!editingRole || editingRole.isSystem || isSubmitting) return;

    setFormError(null);
    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/admin/roles/${editingRole.id}`, {
        method: "DELETE",
      });
      const data = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;

      if (!res.ok || data?.error) {
        setDeleteModalOpen(false);
        setFormError(data?.error ?? t("common.networkError"));
        return;
      }

      setRoles((prev) => prev.filter((row) => row.id !== editingRole.id));
      setDeleteModalOpen(false);
      setDrawerOpen(false);
      showToast(t("admin.roleDeleted"), "success");
      router.refresh();
    } catch {
      setDeleteModalOpen(false);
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
            {t("admin.rolesTitle")}
          </h1>
          <p className="mt-0.5 text-sm text-ink-secondary">
            {t("admin.rolesSubtitle")}
          </p>
        </div>

        <Button
          variant="primary"
          onClick={openCreateDrawer}
          disabled={stores.length === 0}
          className="rounded-full px-5"
        >
          <Plus className="size-4" aria-hidden="true" />
          <span>{t("admin.createRole")}</span>
        </Button>
      </header>

      <div className="flex flex-wrap items-center gap-3">
        <select
          value={filterStoreId}
          onChange={(e) => setFilterStoreId(e.target.value)}
          aria-label={t("admin.selectStore")}
          className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-sm text-ink-primary focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
        >
          <option value="ALL">{t("admin.allStores")}</option>
          {stores.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>

      {filteredRoles.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-border-subtle bg-surface px-6 py-16 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-surface-tonal text-ink-muted">
            <ShieldCheck className="size-6" aria-hidden="true" />
          </span>
          <p className="mt-4 text-sm font-medium text-ink-secondary">
            {t("admin.emptyRoles")}
          </p>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {filteredRoles.map((role) => (
            <article
              key={role.id}
              className="flex items-start justify-between gap-3 rounded-2xl border border-border-subtle bg-surface p-5"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="truncate text-base font-bold text-ink-primary">
                    {role.name}
                  </h2>
                  <Badge variant={role.isSystem ? "primary" : "neutral"}>
                    {role.isSystem
                      ? t("rbac.systemRole")
                      : t("rbac.customRole")}
                  </Badge>
                </div>
                <p className="mt-1 text-xs text-ink-secondary">
                  {role.storeName}
                </p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <Badge variant="neutral">
                    {t("rbac.permissionsCount", {
                      count: role.permissionCodes.length,
                    })}
                  </Badge>
                  <Badge variant="neutral">
                    {t("rbac.membersCount", { count: role.memberCount })}
                  </Badge>
                </div>
              </div>

              <button
                type="button"
                onClick={() => openEditDrawer(role)}
                aria-label={`${t("common.edit")} ${role.name}`}
                className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-surface-subtle text-ink-secondary transition-colors hover:bg-active-pill hover:text-on-primary-container"
              >
                <Pencil className="size-4" aria-hidden="true" />
              </button>
            </article>
          ))}
        </div>
      )}

      <SlideOverDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={
          drawerMode === "edit" ? t("admin.editRole") : t("admin.createRole")
        }
        description={
          drawerMode === "edit" && editingRole
            ? editingRole.storeName
            : undefined
        }
        headerActions={
          drawerMode === "edit" && editingRole && !editingRole.isSystem ? (
            <button
              type="button"
              onClick={() => setDeleteModalOpen(true)}
              disabled={isSubmitting}
              aria-label={t("common.delete")}
              className="inline-flex size-11 cursor-pointer items-center justify-center rounded-xl text-danger transition-colors hover:bg-danger-bg disabled:opacity-50"
            >
              <Trash2 className="size-4" aria-hidden="true" />
            </button>
          ) : undefined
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
              form="admin-role-form"
              disabled={isSubmitting}
            >
              {isSubmitting ? t("common.saving") : t("common.save")}
            </Button>
          </>
        }
      >
        <form
          id="admin-role-form"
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

          {drawerMode === "create" ? (
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="admin-role-store"
                className="text-sm font-medium text-ink-primary"
              >
                {t("admin.selectStore")}
              </label>
              <select
                id="admin-role-store"
                value={storeId}
                onChange={(e) => setStoreId(e.target.value)}
                disabled={isSubmitting}
                className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-sm text-ink-primary"
              >
                {stores.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          <Input
            id="admin-role-name"
            label={t("roles.name")}
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            minLength={2}
            maxLength={60}
            disabled={
              isSubmitting || (drawerMode === "edit" && editingRole?.isSystem)
            }
          />

          <div className="flex flex-col gap-2">
            <p className="text-sm font-medium text-ink-primary">
              {t("roles.permissions")}
            </p>
            <PermissionMatrixField
              selectedCodes={permissionCodes}
              onChange={setPermissionCodes}
              targetSystemKey={editingRole?.systemKey}
              disabled={isSubmitting}
            />
          </div>
        </form>
      </SlideOverDrawer>

      <Modal
        open={deleteModalOpen && editingRole !== null}
        onClose={() => {
          if (!isSubmitting) setDeleteModalOpen(false);
        }}
        title={t("common.delete")}
        description={
          editingRole
            ? t("roles.deleteConfirm", { name: editingRole.name })
            : undefined
        }
        footer={
          <>
            <Button
              variant="outlined"
              onClick={() => setDeleteModalOpen(false)}
              disabled={isSubmitting}
            >
              {t("common.cancel")}
            </Button>
            <Button
              variant="destructive"
              onClick={handleConfirmDelete}
              disabled={isSubmitting}
            >
              {isSubmitting ? t("common.saving") : t("common.delete")}
            </Button>
          </>
        }
      >
        <p className="text-sm text-ink-secondary">
          {editingRole
            ? t("roles.deleteConfirm", { name: editingRole.name })
            : ""}
        </p>
      </Modal>
    </div>
  );
}

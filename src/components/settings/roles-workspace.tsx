"use client";

import { ArrowLeft, Pencil, Plus, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { EditRoleDrawer } from "@/components/settings/edit-role-drawer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/lib/i18n/i18n-provider";
import type { PermissionCode } from "@/lib/rbac/permissions";
import type { StoreRoleDto } from "@/lib/settings/store-rbac-queries";

export interface RolesWorkspaceProps {
  initialRoles: StoreRoleDto[];
  actorIsOwner: boolean;
  actorPermissions: PermissionCode[];
}

export function RolesWorkspace({
  initialRoles,
  actorIsOwner,
  actorPermissions,
}: RolesWorkspaceProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const { t } = useI18n();

  const [roles, setRoles] = useState<StoreRoleDto[]>(initialRoles);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState<"create" | "edit">("create");
  const [editingRole, setEditingRole] = useState<StoreRoleDto | null>(null);
  const [drawerKey, setDrawerKey] = useState(0);

  const openCreateDrawer = () => {
    setDrawerMode("create");
    setEditingRole(null);
    setDrawerKey((k) => k + 1);
    setDrawerOpen(true);
  };

  const openEditDrawer = (role: StoreRoleDto) => {
    setDrawerMode("edit");
    setEditingRole(role);
    setDrawerKey((k) => k + 1);
    setDrawerOpen(true);
  };

  const handleSaved = (saved: StoreRoleDto, mode: "create" | "edit") => {
    setRoles((prev) =>
      mode === "edit"
        ? prev.map((row) => (row.id === saved.id ? saved : row))
        : [...prev, saved],
    );
    setDrawerOpen(false);
    showToast(
      mode === "edit" ? t("roles.saved") : t("roles.created"),
      "success",
    );
    router.refresh();
  };

  const handleDeleted = (roleId: string) => {
    setRoles((prev) => prev.filter((row) => row.id !== roleId));
    setDrawerOpen(false);
    showToast(t("roles.deleted"), "success");
    router.refresh();
  };

  return (
    <div className="flex flex-col gap-5 p-4 md:p-0">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2">
          <Link
            href="/pengaturan"
            aria-label={t("common.backToSettings")}
            className="-ml-2 inline-flex size-11 shrink-0 items-center justify-center rounded-xl text-ink-primary transition-colors hover:bg-surface-tonal md:hidden"
          >
            <ArrowLeft className="size-5" aria-hidden="true" />
          </Link>
          <div className="min-w-0">
            <h1 className="text-xl font-bold tracking-tight text-ink-primary md:text-2xl">
              {t("roles.title")}
            </h1>
            <p className="mt-0.5 text-sm text-ink-secondary">
              {t("roles.subtitle")}
            </p>
          </div>
        </div>

        <Button
          variant="primary"
          onClick={openCreateDrawer}
          className="rounded-full px-5"
        >
          <Plus className="size-4" aria-hidden="true" />
          <span>{t("roles.add")}</span>
        </Button>
      </header>

      {roles.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-border-subtle bg-surface px-6 py-16 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-surface-tonal text-ink-muted">
            <ShieldCheck className="size-6" aria-hidden="true" />
          </span>
          <p className="mt-4 text-sm font-medium text-ink-secondary">
            {t("roles.empty")}
          </p>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {roles.map((role) => (
            <article
              key={role.id}
              className="flex items-start justify-between gap-3 rounded-2xl border border-border-subtle bg-surface p-4"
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

      <EditRoleDrawer
        key={drawerKey}
        open={drawerOpen}
        mode={drawerMode}
        role={editingRole}
        actorIsOwner={actorIsOwner}
        actorPermissions={actorPermissions}
        onClose={() => setDrawerOpen(false)}
        onSaved={handleSaved}
        onDeleted={handleDeleted}
      />
    </div>
  );
}

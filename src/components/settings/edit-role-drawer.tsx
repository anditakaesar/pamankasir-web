"use client";

import { Trash2 } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { PermissionMatrixField } from "@/components/rbac/permission-matrix-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { SlideOverDrawer } from "@/components/ui/slide-over-drawer";
import { useI18n } from "@/lib/i18n/i18n-provider";
import { SYSTEM_ROLE_KEYS, type PermissionCode } from "@/lib/rbac/permissions";
import type { StoreRoleDto } from "@/lib/settings/store-rbac-queries";

export interface EditRoleDrawerProps {
  open: boolean;
  mode: "create" | "edit";
  role: StoreRoleDto | null;
  actorIsOwner: boolean;
  actorPermissions: readonly PermissionCode[];
  onClose: () => void;
  onSaved: (role: StoreRoleDto, mode: "create" | "edit") => void;
  onDeleted: (roleId: string) => void;
}

export function EditRoleDrawer({
  open,
  mode,
  role,
  actorIsOwner,
  actorPermissions,
  onClose,
  onSaved,
  onDeleted,
}: EditRoleDrawerProps) {
  const { t } = useI18n();
  const isEdit = mode === "edit" && role !== null;
  const actorPermSet = useMemo(
    () => new Set<PermissionCode>(actorPermissions),
    [actorPermissions],
  );

  const [name, setName] = useState(() => (isEdit ? role.name : ""));
  const [permissionCodes, setPermissionCodes] = useState<PermissionCode[]>(
    () =>
      isEdit
        ? role.permissionCodes
        : (["pos:access", "orders:read"] as PermissionCode[]).filter(
            (code) => actorIsOwner || actorPermSet.has(code),
          ),
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);

  const isLockedOwnerRole =
    isEdit && role.systemKey === SYSTEM_ROLE_KEYS.OWNER && !actorIsOwner;
  const hasUnheldExisting =
    isEdit &&
    !actorIsOwner &&
    role.permissionCodes.some((code) => !actorPermSet.has(code));
  const formLocked = isLockedOwnerRole || hasUnheldExisting;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting || formLocked) return;
    setFormError(null);
    setIsSubmitting(true);

    try {
      const url = isEdit ? `/api/store/roles/${role.id}` : "/api/store/roles";
      const method = isEdit ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, permissionCodes }),
      });

      const data = (await res.json().catch(() => null)) as
        (StoreRoleDto & { error?: string }) | null;

      if (!res.ok || !data || data.error) {
        setFormError(data?.error ?? t("common.networkError"));
        return;
      }

      onSaved(data, mode);
    } catch {
      setFormError(t("common.networkError"));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!isEdit || role.isSystem || isSubmitting || formLocked) return;

    setFormError(null);
    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/store/roles/${role.id}`, {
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

      setDeleteModalOpen(false);
      onDeleted(role.id);
    } catch {
      setDeleteModalOpen(false);
      setFormError(t("common.networkError"));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <SlideOverDrawer
        open={open}
        onClose={onClose}
        title={isEdit ? t("roles.edit") : t("roles.add")}
        headerActions={
          isEdit && !role.isSystem && !formLocked ? (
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
              onClick={onClose}
              disabled={isSubmitting}
            >
              {t("common.cancel")}
            </Button>
            {!formLocked ? (
              <Button
                type="submit"
                form="store-role-form"
                disabled={isSubmitting}
              >
                {isSubmitting ? t("common.saving") : t("common.save")}
              </Button>
            ) : null}
          </>
        }
      >
        <form
          id="store-role-form"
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

          {isLockedOwnerRole ? (
            <p className="rounded-xl border border-border-subtle bg-surface-subtle px-3.5 py-2.5 text-xs text-ink-secondary">
              {t("roles.ownerRoleLockedHint")}
            </p>
          ) : !actorIsOwner ? (
            <p className="rounded-xl border border-border-subtle bg-surface-subtle px-3.5 py-2.5 text-xs text-ink-secondary">
              {t("roles.unheldPermHint")}
            </p>
          ) : null}

          <Input
            id="store-role-name"
            label={t("roles.name")}
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            minLength={2}
            maxLength={60}
            disabled={isSubmitting || formLocked || (isEdit && role.isSystem)}
          />

          <div className="flex flex-col gap-2">
            <p className="text-sm font-medium text-ink-primary">
              {t("roles.permissions")}
            </p>
            <PermissionMatrixField
              selectedCodes={permissionCodes}
              onChange={setPermissionCodes}
              targetSystemKey={isEdit ? role.systemKey : null}
              disabled={isSubmitting || formLocked}
              actorPermissionSet={actorIsOwner ? undefined : actorPermSet}
            />
          </div>
        </form>
      </SlideOverDrawer>

      <Modal
        open={deleteModalOpen && isEdit}
        onClose={() => {
          if (!isSubmitting) setDeleteModalOpen(false);
        }}
        title={t("common.delete")}
        description={
          isEdit ? t("roles.deleteConfirm", { name: role.name }) : undefined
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
          {isEdit ? t("roles.deleteConfirm", { name: role.name }) : ""}
        </p>
      </Modal>
    </>
  );
}

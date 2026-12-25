"use client";

import { useMemo, useState, type FormEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SlideOverDrawer } from "@/components/ui/slide-over-drawer";
import { Switch } from "@/components/ui/switch";
import { useI18n } from "@/lib/i18n/i18n-provider";
import { SYSTEM_ROLE_KEYS, type PermissionCode } from "@/lib/rbac/permissions";
import type {
  StoreMemberDto,
  StoreRoleDto,
} from "@/lib/settings/store-rbac-queries";

export interface EditMemberDrawerProps {
  open: boolean;
  mode: "create" | "edit";
  member: StoreMemberDto | null;
  roles: StoreRoleDto[];
  actorIsOwner: boolean;
  actorPermissions: readonly PermissionCode[];
  onClose: () => void;
  onSaved: (member: StoreMemberDto, mode: "create" | "edit") => void;
}

export function EditMemberDrawer({
  open,
  mode,
  member,
  roles,
  actorIsOwner,
  actorPermissions,
  onClose,
  onSaved,
}: EditMemberDrawerProps) {
  const { t } = useI18n();
  const isEdit = mode === "edit" && member !== null;
  const actorPermSet = useMemo(
    () => new Set<PermissionCode>(actorPermissions),
    [actorPermissions],
  );

  const isRoleLocked = (role: StoreRoleDto) => {
    if (actorIsOwner) return false;
    if (role.systemKey === SYSTEM_ROLE_KEYS.OWNER) return true;
    return role.permissionCodes.some((code) => !actorPermSet.has(code));
  };

  const [name, setName] = useState(() => (isEdit ? (member.name ?? "") : ""));
  const [email, setEmail] = useState(() => (isEdit ? member.email : ""));
  const [password, setPassword] = useState("");
  const [selectedRoleIds, setSelectedRoleIds] = useState<string[]>(() => {
    if (isEdit) return member.roles.map((r) => r.id);
    const cashierRole = roles.find(
      (r) => r.systemKey === SYSTEM_ROLE_KEYS.CASHIER && !isRoleLocked(r),
    );
    return cashierRole ? [cashierRole.id] : [];
  });
  const [isActive, setIsActive] = useState(() =>
    isEdit ? member.membershipIsActive : true,
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const toggleRole = (role: StoreRoleDto) => {
    if (isRoleLocked(role)) return;
    setSelectedRoleIds((prev) =>
      prev.includes(role.id)
        ? prev.filter((id) => id !== role.id)
        : [...prev, role.id],
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setFormError(null);
    setIsSubmitting(true);

    try {
      const url = isEdit
        ? `/api/store/members/${member.userId}`
        : "/api/store/members";
      const method = isEdit ? "PATCH" : "POST";
      const payload = isEdit
        ? { name, password, roleIds: selectedRoleIds, isActive }
        : { name, email, password, roleIds: selectedRoleIds };

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json().catch(() => null)) as
        (StoreMemberDto & { error?: string }) | null;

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

  return (
    <SlideOverDrawer
      open={open}
      onClose={onClose}
      title={isEdit ? t("members.edit") : t("members.add")}
      description={isEdit ? member.email : undefined}
      footer={
        <>
          <Button variant="outlined" onClick={onClose} disabled={isSubmitting}>
            {t("common.cancel")}
          </Button>
          <Button
            type="submit"
            form="store-member-form"
            disabled={isSubmitting}
          >
            {isSubmitting ? t("common.saving") : t("common.save")}
          </Button>
        </>
      }
    >
      <form
        id="store-member-form"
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

        {!actorIsOwner ? (
          <p className="rounded-xl border border-border-subtle bg-surface-subtle px-3.5 py-2.5 text-xs text-ink-secondary">
            {t("members.ownerLockedHint")} {t("members.unheldRoleLockedHint")}
          </p>
        ) : null}

        <Input
          id="member-name"
          label={t("members.name")}
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          minLength={2}
          maxLength={100}
          disabled={isSubmitting}
        />

        <Input
          id="member-email"
          type="email"
          label={t("members.email")}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          maxLength={254}
          disabled={isEdit || isSubmitting}
        />

        <Input
          id="member-password"
          type="password"
          label={t("members.password")}
          hint={
            isEdit ? t("members.passwordEditHint") : t("members.passwordHint")
          }
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required={!isEdit}
          minLength={!isEdit ? 8 : undefined}
          maxLength={128}
          disabled={isSubmitting}
        />

        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm font-medium text-ink-primary">
            {t("members.roles")}
          </legend>
          <div className="divide-y divide-border-subtle overflow-hidden rounded-2xl border border-border-subtle bg-surface">
            {roles.map((role) => {
              const checked = selectedRoleIds.includes(role.id);
              const lockedRole = isRoleLocked(role);
              return (
                <label
                  key={role.id}
                  className="flex min-h-12 cursor-pointer items-center gap-3 px-4 py-2.5 text-sm transition-colors hover:bg-surface-subtle has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-65"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={isSubmitting || lockedRole}
                    onChange={() => toggleRole(role)}
                    className="size-4 shrink-0 cursor-pointer rounded border-border-strong accent-primary disabled:cursor-not-allowed"
                  />
                  <span className="flex-1 font-medium text-ink-primary">
                    {role.name}
                  </span>
                  <Badge variant={role.isSystem ? "primary" : "neutral"}>
                    {role.isSystem
                      ? t("rbac.systemRole")
                      : t("rbac.customRole")}
                  </Badge>
                </label>
              );
            })}
          </div>
        </fieldset>

        {isEdit ? (
          <div className="flex items-center justify-between rounded-2xl border border-border-subtle bg-surface-subtle px-4 py-3">
            <span className="text-sm font-medium text-ink-primary">
              {t("members.statusActive")}
            </span>
            <Switch
              checked={isActive}
              onCheckedChange={setIsActive}
              disabled={isSubmitting}
              aria-label={t("members.statusActive")}
            />
          </div>
        ) : null}
      </form>
    </SlideOverDrawer>
  );
}

"use client";

import { Lock } from "lucide-react";
import { cn } from "@/lib/format";
import { useI18n } from "@/lib/i18n/i18n-provider";
import {
  PERMISSION_LABEL_KEYS,
  PERMISSION_MODULE_LABEL_KEYS,
} from "@/lib/rbac/labels";
import {
  OWNER_REQUIRED_PERMISSIONS,
  PERMISSION_MODULES,
  PERMISSIONS,
  SYSTEM_ROLE_KEYS,
  type PermissionCode,
} from "@/lib/rbac/permissions";

export interface PermissionMatrixFieldProps {
  selectedCodes: readonly PermissionCode[];
  onChange: (nextCodes: PermissionCode[]) => void;
  targetSystemKey?: string | null;
  disabled?: boolean;
  /** When defined (non-Owner store actor), permissions outside this set are locked off. */
  actorPermissionSet?: ReadonlySet<PermissionCode>;
}

export function PermissionMatrixField({
  selectedCodes,
  onChange,
  targetSystemKey,
  disabled = false,
  actorPermissionSet,
}: PermissionMatrixFieldProps) {
  const { t } = useI18n();
  const selectedSet = new Set(selectedCodes);
  const isOwnerRole = targetSystemKey === SYSTEM_ROLE_KEYS.OWNER;
  const requiredSet = new Set<PermissionCode>(
    isOwnerRole ? OWNER_REQUIRED_PERMISSIONS : [],
  );

  const toggle = (code: PermissionCode) => {
    if (disabled || requiredSet.has(code)) return;
    if (actorPermissionSet && !actorPermissionSet.has(code)) return;

    const next = new Set(selectedSet);
    if (next.has(code)) {
      next.delete(code);
    } else {
      next.add(code);
    }
    onChange(Array.from(next));
  };

  return (
    <div className="flex flex-col gap-3">
      {PERMISSION_MODULES.map((mod) => {
        const items = PERMISSIONS.filter((perm) => perm.module === mod);
        if (items.length === 0) return null;

        return (
          <fieldset
            key={mod}
            className="overflow-hidden rounded-2xl border border-border-subtle bg-surface"
          >
            <legend className="sr-only">
              {t(PERMISSION_MODULE_LABEL_KEYS[mod])}
            </legend>
            <div className="border-b border-border-subtle bg-surface-subtle px-4 py-2.5 text-xs font-bold tracking-wide text-ink-secondary uppercase">
              {t(PERMISSION_MODULE_LABEL_KEYS[mod])}
            </div>
            <div className="divide-y divide-border-subtle">
              {items.map((perm) => {
                const isChecked = selectedSet.has(perm.code);
                const isLockedRequired = requiredSet.has(perm.code);
                const isLockedUnheld = Boolean(
                  actorPermissionSet && !actorPermissionSet.has(perm.code),
                );
                const isDisabled =
                  disabled || isLockedRequired || isLockedUnheld;

                return (
                  <label
                    key={perm.code}
                    className={cn(
                      "flex min-h-12 items-start gap-3 px-4 py-3 text-sm transition-colors select-none",
                      isDisabled
                        ? "cursor-not-allowed bg-surface-subtle/60 opacity-75"
                        : "cursor-pointer hover:bg-surface-subtle",
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      disabled={isDisabled}
                      onChange={() => toggle(perm.code)}
                      className="mt-0.5 size-4 shrink-0 cursor-pointer rounded border-border-strong accent-primary disabled:cursor-not-allowed"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-ink-primary">
                        {t(PERMISSION_LABEL_KEYS[perm.code])}
                      </p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                        <code className="font-mono">{perm.code}</code>
                        {isLockedRequired ? (
                          <span className="inline-flex items-center gap-1 font-medium text-primary">
                            <Lock className="size-3" aria-hidden="true" />
                            {t("rbac.lockedOwnerPerm")}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>
          </fieldset>
        );
      })}
    </div>
  );
}

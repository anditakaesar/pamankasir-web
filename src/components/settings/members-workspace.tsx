"use client";

import { ArrowLeft, Pencil, Plus, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { EditMemberDrawer } from "@/components/settings/edit-member-drawer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SearchInput } from "@/components/ui/search-input";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/format";
import { useI18n } from "@/lib/i18n/i18n-provider";
import { SYSTEM_ROLE_KEYS, type PermissionCode } from "@/lib/rbac/permissions";
import type {
  StoreMemberDto,
  StoreRoleDto,
} from "@/lib/settings/store-rbac-queries";

export interface MembersWorkspaceProps {
  initialMembers: StoreMemberDto[];
  roles: StoreRoleDto[];
  actorIsOwner: boolean;
  actorPermissions: readonly PermissionCode[];
}

export function MembersWorkspace({
  initialMembers,
  roles,
  actorIsOwner,
  actorPermissions,
}: MembersWorkspaceProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const { t } = useI18n();
  const actorPermSet = useMemo(
    () => new Set<PermissionCode>(actorPermissions),
    [actorPermissions],
  );

  const [members, setMembers] = useState<StoreMemberDto[]>(initialMembers);
  const [search, setSearch] = useState("");

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState<"create" | "edit">("create");
  const [editingMember, setEditingMember] = useState<StoreMemberDto | null>(
    null,
  );
  const [drawerKey, setDrawerKey] = useState(0);

  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return members;
    return members.filter(
      (m) =>
        (m.name ?? "").toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q),
    );
  }, [members, search]);

  const openCreateDrawer = () => {
    setDrawerMode("create");
    setEditingMember(null);
    setDrawerKey((k) => k + 1);
    setDrawerOpen(true);
  };

  const openEditDrawer = (member: StoreMemberDto) => {
    setDrawerMode("edit");
    setEditingMember(member);
    setDrawerKey((k) => k + 1);
    setDrawerOpen(true);
  };

  const handleSaved = (saved: StoreMemberDto, mode: "create" | "edit") => {
    setMembers((prev) =>
      mode === "edit"
        ? prev.map((row) => (row.userId === saved.userId ? saved : row))
        : [...prev, saved],
    );
    setDrawerOpen(false);
    showToast(
      mode === "edit" ? t("members.saved") : t("members.created"),
      "success",
    );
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
              {t("members.title")}
            </h1>
            <p className="mt-0.5 text-sm text-ink-secondary">
              {t("members.subtitle")}
            </p>
          </div>
        </div>

        <Button
          variant="primary"
          onClick={openCreateDrawer}
          className="rounded-full px-5"
        >
          <Plus className="size-4" aria-hidden="true" />
          <span>{t("members.add")}</span>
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
          {t("rbac.membersCount", { count: filteredMembers.length })}
        </p>
      </div>

      {filteredMembers.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-border-subtle bg-surface px-6 py-16 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-surface-tonal text-ink-muted">
            <Users className="size-6" aria-hidden="true" />
          </span>
          <p className="mt-4 text-sm font-medium text-ink-secondary">
            {t("members.empty")}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          {filteredMembers.map((member) => {
            const isActive = member.userIsActive && member.membershipIsActive;
            const targetIsOwner = member.roles.some(
              (r) => r.systemKey === SYSTEM_ROLE_KEYS.OWNER,
            );
            const hasUnheldRole =
              !actorIsOwner &&
              member.roles.some((r) =>
                r.permissionCodes.some((code) => !actorPermSet.has(code)),
              );
            const canEdit = actorIsOwner || (!targetIsOwner && !hasUnheldRole);

            return (
              <article
                key={member.userId}
                className={cn(
                  "flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border-subtle bg-surface p-4",
                  !isActive && "opacity-75",
                )}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate text-sm font-semibold text-ink-primary">
                      {member.name || "—"}
                    </h2>
                    <Badge variant={isActive ? "success" : "danger"}>
                      {!member.userIsActive
                        ? t("members.statusPlatformSuspended")
                        : !member.membershipIsActive
                          ? t("members.statusStoreInactive")
                          : t("common.active")}
                    </Badge>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-ink-muted">
                    {member.email}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {member.roles.length > 0 ? (
                      member.roles.map((r) => (
                        <Badge
                          key={r.id}
                          variant={
                            r.systemKey === SYSTEM_ROLE_KEYS.OWNER
                              ? "primary"
                              : "neutral"
                          }
                        >
                          {r.name}
                        </Badge>
                      ))
                    ) : (
                      <Badge variant="neutral">—</Badge>
                    )}
                  </div>
                </div>

                {canEdit ? (
                  <button
                    type="button"
                    onClick={() => openEditDrawer(member)}
                    aria-label={`${t("common.edit")} ${member.email}`}
                    className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-surface-subtle text-ink-secondary transition-colors hover:bg-active-pill hover:text-on-primary-container"
                  >
                    <Pencil className="size-4" aria-hidden="true" />
                  </button>
                ) : null}
              </article>
            );
          })}
        </div>
      )}

      <EditMemberDrawer
        key={drawerKey}
        open={drawerOpen}
        mode={drawerMode}
        member={editingMember}
        roles={roles}
        actorIsOwner={actorIsOwner}
        actorPermissions={actorPermissions}
        onClose={() => setDrawerOpen(false)}
        onSaved={handleSaved}
      />
    </div>
  );
}

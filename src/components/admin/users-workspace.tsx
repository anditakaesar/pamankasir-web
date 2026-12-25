"use client";

import { Pencil, Plus, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SearchInput } from "@/components/ui/search-input";
import { SlideOverDrawer } from "@/components/ui/slide-over-drawer";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/ui/toast";
import type { AdminUserDto } from "@/lib/admin/queries";
import { cn } from "@/lib/format";
import { useI18n } from "@/lib/i18n/i18n-provider";

export interface UsersWorkspaceProps {
  initialUsers: AdminUserDto[];
  stores: Array<{ id: string; name: string; isActive: boolean }>;
  roles: Array<{
    id: string;
    storeId: string;
    name: string;
    isSystem: boolean;
    systemKey: string | null;
  }>;
}

export function UsersWorkspace({
  initialUsers,
  stores,
  roles,
}: UsersWorkspaceProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const { t } = useI18n();

  const [users, setUsers] = useState<AdminUserDto[]>(initialUsers);
  const [search, setSearch] = useState("");
  const [filterStoreId, setFilterStoreId] = useState("ALL");

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState<"create" | "edit">("create");
  const [editingUser, setEditingUser] = useState<AdminUserDto | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [storeId, setStoreId] = useState(stores[0]?.id ?? "");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [selectedRoleIds, setSelectedRoleIds] = useState<string[]>([]);
  const [isActive, setIsActive] = useState(true);
  const [membershipIsActive, setMembershipIsActive] = useState(true);

  const availableRoles = useMemo(
    () => roles.filter((r) => r.storeId === storeId),
    [roles, storeId],
  );

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (filterStoreId !== "ALL" && u.storeId !== filterStoreId) return false;
      if (!q) return true;
      return (
        (u.name ?? "").toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.storeName.toLowerCase().includes(q)
      );
    });
  }, [users, search, filterStoreId]);

  const openCreateDrawer = () => {
    const defaultStoreId =
      filterStoreId !== "ALL" ? filterStoreId : (stores[0]?.id ?? "");
    const storeRoles = roles.filter((r) => r.storeId === defaultStoreId);
    const cashierRole = storeRoles.find((r) => r.systemKey === "CASHIER");

    setDrawerMode("create");
    setEditingUser(null);
    setStoreId(defaultStoreId);
    setName("");
    setEmail("");
    setPassword("");
    setSelectedRoleIds(cashierRole ? [cashierRole.id] : []);
    setIsActive(true);
    setMembershipIsActive(true);
    setFormError(null);
    setDrawerOpen(true);
  };

  const openEditDrawer = (user: AdminUserDto) => {
    setDrawerMode("edit");
    setEditingUser(user);
    setStoreId(user.storeId);
    setName(user.name ?? "");
    setEmail(user.email);
    setPassword("");
    setSelectedRoleIds(user.roles.map((r) => r.id));
    setIsActive(user.isActive);
    setMembershipIsActive(user.membershipIsActive);
    setFormError(null);
    setDrawerOpen(true);
  };

  const handleStoreChange = (nextStoreId: string) => {
    setStoreId(nextStoreId);
    const storeRoles = roles.filter((r) => r.storeId === nextStoreId);
    const cashierRole = storeRoles.find((r) => r.systemKey === "CASHIER");
    setSelectedRoleIds(cashierRole ? [cashierRole.id] : []);
  };

  const toggleRole = (roleId: string) => {
    setSelectedRoleIds((prev) =>
      prev.includes(roleId)
        ? prev.filter((id) => id !== roleId)
        : [...prev, roleId],
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setFormError(null);
    setIsSubmitting(true);

    try {
      const isEdit = drawerMode === "edit" && editingUser !== null;
      const url = isEdit
        ? `/api/admin/users/${editingUser.id}`
        : "/api/admin/users";
      const method = isEdit ? "PATCH" : "POST";
      const payload = isEdit
        ? {
            name,
            password,
            roleIds: selectedRoleIds,
            isActive,
            membershipIsActive,
          }
        : { storeId, name, email, password, roleIds: selectedRoleIds };

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json().catch(() => null)) as
        (AdminUserDto & { error?: string }) | null;

      if (!res.ok || !data || data.error) {
        setFormError(data?.error ?? t("common.networkError"));
        return;
      }

      setUsers((prev) =>
        isEdit
          ? prev.map((row) => (row.id === data.id ? data : row))
          : [data, ...prev],
      );
      setDrawerOpen(false);
      showToast(
        isEdit ? t("admin.userSaved") : t("admin.userCreated"),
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
            {t("admin.usersTitle")}
          </h1>
          <p className="mt-0.5 text-sm text-ink-secondary">
            {t("admin.usersSubtitle")}
          </p>
        </div>

        <Button
          variant="primary"
          onClick={openCreateDrawer}
          disabled={stores.length === 0}
          className="rounded-full px-5"
        >
          <Plus className="size-4" aria-hidden="true" />
          <span>{t("admin.createUser")}</span>
        </Button>
      </header>

      <div className="flex flex-wrap items-center gap-3">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder={t("common.search")}
          className="w-full sm:max-w-xs"
        />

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

      {filteredUsers.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-border-subtle bg-surface px-6 py-16 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-surface-tonal text-ink-muted">
            <Users className="size-6" aria-hidden="true" />
          </span>
          <p className="mt-4 text-sm font-medium text-ink-secondary">
            {t("admin.emptyUsers")}
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border-subtle bg-surface">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-left">
              <thead>
                <tr className="border-b border-border-subtle bg-surface-subtle text-xs font-semibold text-ink-secondary">
                  <th className="px-5 py-3.5">{t("members.name")}</th>
                  <th className="px-4 py-3.5">{t("admin.navStores")}</th>
                  <th className="px-4 py-3.5">{t("members.roles")}</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">{t("common.edit")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {filteredUsers.map((user) => (
                  <tr
                    key={user.id}
                    className={cn(
                      "transition-colors hover:bg-surface-subtle/70",
                      (!user.isActive || !user.membershipIsActive) &&
                        "opacity-70",
                    )}
                  >
                    <td className="px-5 py-3.5">
                      <p className="text-sm font-semibold text-ink-primary">
                        {user.name || "—"}
                      </p>
                      <p className="text-xs text-ink-muted">{user.email}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm text-ink-primary">
                          {user.storeName}
                        </span>
                        {!user.storeIsActive ? (
                          <Badge variant="danger">{t("rbac.suspended")}</Badge>
                        ) : null}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap gap-1.5">
                        {user.roles.length > 0 ? (
                          user.roles.map((r) => (
                            <Badge
                              key={r.id}
                              variant={
                                r.systemKey === "OWNER" ? "primary" : "neutral"
                              }
                            >
                              {r.name}
                            </Badge>
                          ))
                        ) : (
                          <Badge variant="neutral">—</Badge>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge
                        variant={
                          user.isActive && user.membershipIsActive
                            ? "success"
                            : "danger"
                        }
                      >
                        {!user.isActive
                          ? t("members.statusPlatformSuspended")
                          : !user.membershipIsActive
                            ? t("members.statusStoreInactive")
                            : t("common.active")}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => openEditDrawer(user)}
                        aria-label={`${t("common.edit")} ${user.email}`}
                        className="inline-flex size-11 cursor-pointer items-center justify-center rounded-xl bg-surface-subtle text-ink-secondary transition-colors hover:bg-active-pill hover:text-on-primary-container"
                      >
                        <Pencil className="size-4" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <SlideOverDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={
          drawerMode === "edit" ? t("admin.editUser") : t("admin.createUser")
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
              form="admin-user-form"
              disabled={isSubmitting}
            >
              {isSubmitting ? t("common.saving") : t("common.save")}
            </Button>
          </>
        }
      >
        <form
          id="admin-user-form"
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

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="admin-user-store"
              className="text-sm font-medium text-ink-primary"
            >
              {t("admin.selectStore")}
            </label>
            <select
              id="admin-user-store"
              value={storeId}
              onChange={(e) => handleStoreChange(e.target.value)}
              disabled={drawerMode === "edit" || isSubmitting}
              className="min-h-11 rounded-xl border border-border-strong bg-surface px-3 text-sm text-ink-primary disabled:cursor-not-allowed disabled:bg-surface-tonal disabled:opacity-70"
            >
              {stores.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            {drawerMode === "edit" ? (
              <p className="text-xs text-ink-muted">
                {t("admin.userStoreImmutable")}
              </p>
            ) : null}
          </div>

          <Input
            id="admin-user-name"
            label={t("members.name")}
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            minLength={2}
            maxLength={100}
            disabled={isSubmitting}
          />

          <Input
            id="admin-user-email"
            type="email"
            label={t("members.email")}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            maxLength={254}
            disabled={drawerMode === "edit" || isSubmitting}
          />

          <Input
            id="admin-user-password"
            type="password"
            label={t("members.password")}
            hint={
              drawerMode === "edit"
                ? t("members.passwordEditHint")
                : t("members.passwordHint")
            }
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required={drawerMode === "create"}
            minLength={drawerMode === "create" ? 8 : undefined}
            maxLength={128}
            disabled={isSubmitting}
          />

          <fieldset className="flex flex-col gap-2">
            <legend className="text-sm font-medium text-ink-primary">
              {t("members.roles")}
            </legend>
            <div className="divide-y divide-border-subtle overflow-hidden rounded-2xl border border-border-subtle bg-surface">
              {availableRoles.map((role) => {
                const checked = selectedRoleIds.includes(role.id);
                return (
                  <label
                    key={role.id}
                    className="flex min-h-12 cursor-pointer items-center gap-3 px-4 py-2.5 text-sm transition-colors hover:bg-surface-subtle"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={isSubmitting}
                      onChange={() => toggleRole(role.id)}
                      className="size-4 shrink-0 cursor-pointer rounded border-border-strong accent-primary"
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

          {drawerMode === "edit" ? (
            <div className="flex flex-col gap-2.5">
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
              <div className="flex items-center justify-between rounded-2xl border border-border-subtle bg-surface-subtle px-4 py-3">
                <span className="text-sm font-medium text-ink-primary">
                  {t("members.membershipActive")}
                </span>
                <Switch
                  checked={membershipIsActive}
                  onCheckedChange={setMembershipIsActive}
                  disabled={isSubmitting}
                  aria-label={t("members.membershipActive")}
                />
              </div>
            </div>
          ) : null}
        </form>
      </SlideOverDrawer>
    </div>
  );
}

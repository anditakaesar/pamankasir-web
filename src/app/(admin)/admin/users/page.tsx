import { UsersWorkspace } from "@/components/admin/users-workspace";
import {
  listAdminRoles,
  listAdminStores,
  listAdminUsers,
} from "@/lib/admin/queries";
import { requireSuperAdmin } from "@/lib/auth-guard";

export default async function AdminUsersPage() {
  await requireSuperAdmin();
  const [users, stores, roles] = await Promise.all([
    listAdminUsers(),
    listAdminStores(),
    listAdminRoles(),
  ]);

  return (
    <UsersWorkspace
      initialUsers={users}
      stores={stores.map((s) => ({
        id: s.id,
        name: s.name,
        isActive: s.isActive,
      }))}
      roles={roles.map((r) => ({
        id: r.id,
        storeId: r.storeId,
        name: r.name,
        isSystem: r.isSystem,
        systemKey: r.systemKey,
      }))}
    />
  );
}

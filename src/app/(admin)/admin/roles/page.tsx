import { AdminRolesWorkspace } from "@/components/admin/admin-roles-workspace";
import { listAdminRoles, listAdminStores } from "@/lib/admin/queries";
import { requireSuperAdmin } from "@/lib/auth-guard";

export default async function AdminRolesPage() {
  await requireSuperAdmin();
  const [roles, stores] = await Promise.all([
    listAdminRoles(),
    listAdminStores(),
  ]);

  return (
    <AdminRolesWorkspace
      initialRoles={roles}
      stores={stores.map((s) => ({ id: s.id, name: s.name }))}
    />
  );
}

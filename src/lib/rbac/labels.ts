import type { TranslationKey } from "@/lib/i18n/messages-id";
import type { PermissionCode, PermissionModule } from "@/lib/rbac/permissions";

export const PERMISSION_MODULE_LABEL_KEYS: Record<
  PermissionModule,
  TranslationKey
> = {
  KASIR: "rbac.moduleKasir",
  PESANAN: "rbac.modulePesanan",
  MENU: "rbac.moduleMenu",
  PENGATURAN: "rbac.modulePengaturan",
  TIM_PERAN: "rbac.moduleTimPeran",
};

export const PERMISSION_LABEL_KEYS: Record<PermissionCode, TranslationKey> = {
  "pos:access": "rbac.permPosAccess",
  "orders:read": "rbac.permOrdersRead",
  "orders:void": "rbac.permOrdersVoid",
  "menu:read": "rbac.permMenuRead",
  "menu:toggle_status": "rbac.permMenuToggleStatus",
  "menu:manage": "rbac.permMenuManage",
  "settings:printer": "rbac.permSettingsPrinter",
  "settings:charges": "rbac.permSettingsCharges",
  "settings:store": "rbac.permSettingsStore",
  "members:manage": "rbac.permMembersManage",
  "roles:manage": "rbac.permRolesManage",
};

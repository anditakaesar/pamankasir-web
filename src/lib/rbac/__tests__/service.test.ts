import { describe, expect, test } from "bun:test";
import {
  DEFAULT_CASHIER_PERMISSIONS,
  DEFAULT_OWNER_PERMISSIONS,
  PERMISSION_CODES,
} from "../permissions";
import {
  createStoreSchema,
  optionalPasswordSchema,
  passwordSchema,
} from "../schemas";
import {
  assertCanManageMember,
  assertCanManageRole,
  assertNotLastActiveOwnerCount,
  assertSystemRoleProtected,
  getFirstAllowedSettingsRoute,
  getFirstAllowedStoreRoute,
  hasAnyPermission,
  hasPermission,
  RbacError,
} from "../service";

describe("permission helpers", () => {
  test("hasPermission & hasAnyPermission work on Set and Array", () => {
    const cashierSet = new Set(DEFAULT_CASHIER_PERMISSIONS);
    expect(hasPermission(cashierSet, "pos:access")).toBe(true);
    expect(hasPermission(cashierSet, "menu:toggle_status")).toBe(true);
    expect(hasPermission(cashierSet, "menu:manage")).toBe(false);
    expect(hasPermission(DEFAULT_CASHIER_PERMISSIONS, "orders:read")).toBe(
      true,
    );
    expect(
      hasAnyPermission(cashierSet, ["menu:manage", "menu:toggle_status"]),
    ).toBe(true);
    expect(
      hasAnyPermission(cashierSet, ["members:manage", "roles:manage"]),
    ).toBe(false);
  });

  test("getFirstAllowedStoreRoute follows priority order", () => {
    expect(getFirstAllowedStoreRoute(DEFAULT_OWNER_PERMISSIONS)).toBe("/kasir");
    expect(getFirstAllowedStoreRoute(["orders:read", "menu:read"])).toBe(
      "/pesanan",
    );
    expect(getFirstAllowedStoreRoute(["menu:read"])).toBe("/menu");
    expect(getFirstAllowedStoreRoute(["settings:printer"])).toBe(
      "/pengaturan/printer",
    );
    expect(getFirstAllowedStoreRoute(["settings:charges"])).toBe(
      "/pengaturan/biaya-tambahan",
    );
    expect(getFirstAllowedStoreRoute(["members:manage"])).toBe(
      "/pengaturan/pengguna",
    );
    expect(getFirstAllowedStoreRoute(["roles:manage"])).toBe(
      "/pengaturan/peran",
    );
    expect(getFirstAllowedStoreRoute(["menu:toggle_status"])).toBeNull();
    expect(getFirstAllowedStoreRoute([])).toBeNull();
  });

  test("getFirstAllowedSettingsRoute resolves Cashier to printer settings", () => {
    expect(getFirstAllowedSettingsRoute(DEFAULT_OWNER_PERMISSIONS)).toBe(
      "/pengaturan/profil-toko",
    );
    expect(getFirstAllowedSettingsRoute(DEFAULT_CASHIER_PERMISSIONS)).toBe(
      "/pengaturan/printer",
    );
    expect(
      getFirstAllowedSettingsRoute(["pos:access", "orders:read"]),
    ).toBeNull();
  });
});

describe("last-owner invariant", () => {
  test("rejects removing or deactivating sole active owner", () => {
    expect(() => assertNotLastActiveOwnerCount(true, 0)).toThrow(RbacError);
    try {
      assertNotLastActiveOwnerCount(true, 0);
    } catch (err) {
      expect((err as RbacError).status).toBe(409);
    }
  });

  test("allows change when another active owner exists or target is non-owner", () => {
    expect(() => assertNotLastActiveOwnerCount(true, 1)).not.toThrow();
    expect(() => assertNotLastActiveOwnerCount(false, 0)).not.toThrow();
  });
});

describe("system role protection", () => {
  test("blocks deleting system roles", () => {
    expect(() =>
      assertSystemRoleProtected({
        isSystem: true,
        systemKey: "OWNER",
        isDelete: true,
      }),
    ).toThrow(RbacError);
    expect(() =>
      assertSystemRoleProtected({
        isSystem: true,
        systemKey: "CASHIER",
        isDelete: true,
      }),
    ).toThrow(RbacError);
    expect(() =>
      assertSystemRoleProtected({
        isSystem: false,
        systemKey: null,
        isDelete: true,
      }),
    ).not.toThrow();
  });

  test("prevents stripping members:manage or roles:manage from OWNER", () => {
    expect(() =>
      assertSystemRoleProtected({
        isSystem: true,
        systemKey: "OWNER",
        nextPermissionCodes: ["pos:access", "members:manage"],
      }),
    ).toThrow(RbacError);
    expect(() =>
      assertSystemRoleProtected({
        isSystem: true,
        systemKey: "OWNER",
        nextPermissionCodes: ["members:manage", "roles:manage"],
      }),
    ).not.toThrow();
  });

  test("allows customizing CASHIER permissions", () => {
    expect(() =>
      assertSystemRoleProtected({
        isSystem: true,
        systemKey: "CASHIER",
        nextPermissionCodes: ["pos:access"],
      }),
    ).not.toThrow();
  });

  test("blocks renaming system roles while allowing renaming custom roles", () => {
    expect(() =>
      assertSystemRoleProtected({
        isSystem: true,
        systemKey: "OWNER",
        currentName: "Owner",
        nextName: "Boss",
      }),
    ).toThrow(RbacError);
    expect(() =>
      assertSystemRoleProtected({
        isSystem: true,
        systemKey: "CASHIER",
        currentName: "Cashier",
        nextName: "Kasir",
      }),
    ).toThrow(RbacError);
    expect(() =>
      assertSystemRoleProtected({
        isSystem: true,
        systemKey: "CASHIER",
        currentName: "Cashier",
        nextName: "Cashier",
      }),
    ).not.toThrow();
    expect(() =>
      assertSystemRoleProtected({
        isSystem: false,
        systemKey: null,
        currentName: "Supervisor",
        nextName: "Shift Lead",
      }),
    ).not.toThrow();
  });
});

describe("anti-escalation guards", () => {
  test("non-owner cannot modify owner user or touch OWNER role", () => {
    expect(() =>
      assertCanManageMember({
        actorIsOwner: false,
        targetIsOwner: true,
      }),
    ).toThrow(RbacError);

    expect(() =>
      assertCanManageMember({
        actorIsOwner: false,
        targetIsOwner: false,
        nextRoleSystemKeys: ["OWNER"],
      }),
    ).toThrow(RbacError);

    expect(() =>
      assertCanManageMember({
        actorIsOwner: false,
        targetIsOwner: false,
        currentRoleSystemKeys: ["CASHIER"],
        nextRoleSystemKeys: [null],
      }),
    ).not.toThrow();

    expect(() =>
      assertCanManageMember({
        actorIsOwner: true,
        targetIsOwner: true,
        currentRoleSystemKeys: ["OWNER"],
        nextRoleSystemKeys: ["CASHIER"],
      }),
    ).not.toThrow();
  });

  test("non-owner cannot assign or modify members holding unheld permissions", () => {
    const managerPerms = ["pos:access", "members:manage"] as const;

    // Cannot assign role containing unheld permission (menu:manage)
    expect(() =>
      assertCanManageMember({
        actorIsOwner: false,
        actorPermissions: managerPerms,
        targetIsOwner: false,
        nextRoleSystemKeys: [null],
        nextRolePermissionCodes: ["pos:access", "menu:manage"],
      }),
    ).toThrow(RbacError);

    // Cannot edit existing member holding role with unheld permission (settings:charges)
    expect(() =>
      assertCanManageMember({
        actorIsOwner: false,
        actorPermissions: managerPerms,
        targetIsOwner: false,
        currentRoleSystemKeys: [null],
        currentRolePermissionCodes: ["settings:charges"],
        nextRoleSystemKeys: [null],
        nextRolePermissionCodes: ["pos:access"],
      }),
    ).toThrow(RbacError);

    // Allowed when all current and next role permissions are held by actor
    expect(() =>
      assertCanManageMember({
        actorIsOwner: false,
        actorPermissions: managerPerms,
        targetIsOwner: false,
        currentRoleSystemKeys: [null],
        currentRolePermissionCodes: ["pos:access"],
        nextRoleSystemKeys: [null],
        nextRolePermissionCodes: ["pos:access", "members:manage"],
      }),
    ).not.toThrow();
  });

  test("non-owner cannot manage OWNER role or grant unheld permissions", () => {
    const managerPerms = ["pos:access", "roles:manage"] as const;

    expect(() =>
      assertCanManageRole({
        actorIsOwner: false,
        actorPermissions: managerPerms,
        targetSystemKey: "OWNER",
        nextPermissionCodes: ["members:manage", "roles:manage"],
      }),
    ).toThrow(RbacError);

    expect(() =>
      assertCanManageRole({
        actorIsOwner: false,
        actorPermissions: managerPerms,
        targetSystemKey: null,
        nextPermissionCodes: ["pos:access", "menu:manage"],
      }),
    ).toThrow(RbacError);

    expect(() =>
      assertCanManageRole({
        actorIsOwner: false,
        actorPermissions: managerPerms,
        targetSystemKey: null,
        currentPermissionCodes: ["menu:manage"],
        nextPermissionCodes: ["pos:access"],
      }),
    ).toThrow(RbacError);

    expect(() =>
      assertCanManageRole({
        actorIsOwner: false,
        actorPermissions: managerPerms,
        targetSystemKey: null,
        nextPermissionCodes: ["pos:access"],
      }),
    ).not.toThrow();

    expect(() =>
      assertCanManageRole({
        actorIsOwner: true,
        actorPermissions: PERMISSION_CODES,
        targetSystemKey: "OWNER",
        nextPermissionCodes: PERMISSION_CODES,
      }),
    ).not.toThrow();
  });
});

describe("RBAC schemas", () => {
  test("passwordSchema enforces min 8 chars", () => {
    expect(passwordSchema.safeParse("1234567").success).toBe(false);
    expect(passwordSchema.safeParse("12345678").success).toBe(true);
  });

  test("optionalPasswordSchema keeps blank empty and validates non-empty", () => {
    expect(optionalPasswordSchema.parse("")).toBeUndefined();
    expect(optionalPasswordSchema.parse(undefined)).toBeUndefined();
    expect(optionalPasswordSchema.safeParse("short").success).toBe(false);
    expect(optionalPasswordSchema.parse("longenough1")).toBe("longenough1");
  });

  test("createStoreSchema validates store and initial owner fields", () => {
    const parsed = createStoreSchema.safeParse({
      name: "Kedai Baru",
      ownerName: "Budi Owner",
      ownerEmail: "BUDI@EXAMPLE.COM",
      ownerPassword: "password123",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.ownerEmail).toBe("budi@example.com");
      expect(parsed.data.address).toBe("");
    }
  });
});

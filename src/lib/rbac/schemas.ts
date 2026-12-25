import { z } from "zod";
import { PERMISSION_CODES } from "@/lib/rbac/permissions";

export const passwordSchema = z
  .string()
  .min(8, "Kata sandi minimal 8 karakter.")
  .max(128, "Kata sandi maksimal 128 karakter.");

export const optionalPasswordSchema = z
  .string()
  .optional()
  .transform((val) => {
    if (val === undefined || val === "") return undefined;
    return val;
  })
  .pipe(passwordSchema.optional());

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email("Format email tidak valid.")
  .max(254, "Email terlalu panjang.");

export const personNameSchema = z
  .string()
  .trim()
  .min(2, "Nama minimal 2 karakter.")
  .max(100, "Nama maksimal 100 karakter.");

export const roleIdsSchema = z
  .array(z.string().trim().min(1))
  .min(1, "Pilih minimal 1 peran.")
  .transform((ids) => [...new Set(ids)]);

export const permissionCodesSchema = z
  .array(z.enum(PERMISSION_CODES))
  .transform((codes) => [...new Set(codes)]);

// --- Super Admin: Stores ---

export const createStoreSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Nama toko minimal 2 karakter.")
    .max(100, "Nama toko maksimal 100 karakter."),
  address: z
    .string()
    .trim()
    .max(240, "Alamat toko maksimal 240 karakter.")
    .optional()
    .default(""),
  phone: z
    .string()
    .trim()
    .max(40, "Nomor telepon maksimal 40 karakter.")
    .optional()
    .default(""),
  ownerName: personNameSchema,
  ownerEmail: emailSchema,
  ownerPassword: passwordSchema,
});

export const updateStoreSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Nama toko minimal 2 karakter.")
      .max(100, "Nama toko maksimal 100 karakter.")
      .optional(),
    address: z
      .string()
      .trim()
      .max(240, "Alamat toko maksimal 240 karakter.")
      .optional(),
    phone: z
      .string()
      .trim()
      .max(40, "Nomor telepon maksimal 40 karakter.")
      .optional(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Tidak ada perubahan yang dikirim.",
  });

// --- Store Members & Admin Users ---

export const createMemberSchema = z.object({
  name: personNameSchema,
  email: emailSchema,
  password: passwordSchema,
  roleIds: roleIdsSchema,
});

export const updateMemberSchema = z
  .object({
    name: personNameSchema.optional(),
    password: optionalPasswordSchema,
    roleIds: roleIdsSchema.optional(),
    isActive: z.boolean().optional(),
  })
  .refine(
    (data) =>
      data.name !== undefined ||
      data.password !== undefined ||
      data.roleIds !== undefined ||
      data.isActive !== undefined,
    { message: "Tidak ada perubahan yang dikirim." },
  );

export const adminCreateUserSchema = createMemberSchema.extend({
  storeId: z.string().trim().min(1, "Pilih toko terlebih dahulu."),
});

export const adminUpdateUserSchema = z
  .object({
    name: personNameSchema.optional(),
    password: optionalPasswordSchema,
    roleIds: roleIdsSchema.optional(),
    isActive: z.boolean().optional(),
    membershipIsActive: z.boolean().optional(),
  })
  .refine(
    (data) =>
      data.name !== undefined ||
      data.password !== undefined ||
      data.roleIds !== undefined ||
      data.isActive !== undefined ||
      data.membershipIsActive !== undefined,
    { message: "Tidak ada perubahan yang dikirim." },
  );

// --- Roles ---

export const upsertRoleSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Nama peran minimal 2 karakter.")
    .max(60, "Nama peran maksimal 60 karakter."),
  permissionCodes: permissionCodesSchema,
});

export const adminCreateRoleSchema = upsertRoleSchema.extend({
  storeId: z.string().trim().min(1, "Pilih toko terlebih dahulu."),
});

// --- Dedicated Menu Item Status Toggle ---

export const updateMenuItemStatusSchema = z.object({
  isActive: z.boolean(),
});

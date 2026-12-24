import { prisma } from "@/lib/db";
import type {
  AdditionalChargeAdminDto,
  ChargesAdminData,
  StorePrinterDto,
  StoreProfileDto,
  StoreWhatsappDto,
} from "./types";

export const CHARGE_ADMIN_INCLUDE = {
  _count: {
    select: {
      orderCharges: true,
    },
  },
};

export function toChargeAdminDto(row: {
  id: string;
  name: string;
  pricingType: "PERCENTAGE" | "FIXED" | "OPEN";
  value: number;
  autoApply: boolean;
  isActive: boolean;
  sortOrder: number;
  _count: { orderCharges: number };
}): AdditionalChargeAdminDto {
  return {
    id: row.id,
    name: row.name,
    pricingType: row.pricingType,
    value: row.value,
    autoApply: row.autoApply,
    isActive: row.isActive,
    sortOrder: row.sortOrder,
    orderChargeCount: row._count.orderCharges,
  };
}

export async function getStoreProfile(
  storeId: string,
): Promise<StoreProfileDto> {
  const store = await prisma.store.findUnique({
    where: { id: storeId },
    select: {
      id: true,
      name: true,
      address: true,
      phone: true,
    },
  });

  return (
    store ?? {
      id: storeId,
      name: "Paman Kasir",
      address: "",
      phone: "",
    }
  );
}

export async function getStorePrinterSettings(
  storeId: string,
): Promise<StorePrinterDto> {
  const store = await prisma.store.findUnique({
    where: { id: storeId },
    select: {
      id: true,
      name: true,
      address: true,
      phone: true,
      printMode: true,
    },
  });

  return (
    store ?? {
      id: storeId,
      name: "Paman Kasir",
      address: "",
      phone: "",
      printMode: "BROWSER_58MM",
    }
  );
}

export async function getStoreWhatsappSettings(
  storeId: string,
): Promise<StoreWhatsappDto> {
  const store = await prisma.store.findUnique({
    where: { id: storeId },
    select: {
      id: true,
      name: true,
      address: true,
      phone: true,
      whatsappChannel: true,
      whatsappTemplate: true,
    },
  });

  return (
    store ?? {
      id: storeId,
      name: "Paman Kasir",
      address: "",
      phone: "",
      whatsappChannel: "WA_WEB",
      whatsappTemplate: "",
    }
  );
}

export async function getChargesAdminData(
  storeId: string,
): Promise<ChargesAdminData> {
  const [store, rawCharges] = await Promise.all([
    prisma.store.findUnique({
      where: { id: storeId },
      select: { name: true },
    }),
    prisma.additionalCharge.findMany({
      where: { storeId },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      include: CHARGE_ADMIN_INCLUDE,
    }),
  ]);

  return {
    storeName: store?.name ?? "Paman Kasir",
    charges: rawCharges.map(toChargeAdminDto),
  };
}

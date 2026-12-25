import { prisma } from "@/lib/db";
import type {
  PosCategory,
  PosCharge,
  PosMenuItem,
  PosRegisterData,
} from "./types";

export async function getPosCharges(storeId: string): Promise<PosCharge[]> {
  const charges = await prisma.additionalCharge.findMany({
    where: { storeId, isActive: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    select: {
      id: true,
      name: true,
      pricingType: true,
      value: true,
      autoApply: true,
      isActive: true,
      sortOrder: true,
    },
  });

  return charges.map((c) => ({
    id: c.id,
    name: c.name,
    pricingType: c.pricingType,
    value: c.value,
    autoApply: c.autoApply,
    isActive: c.isActive,
    sortOrder: c.sortOrder,
  }));
}

export async function getPosRegisterData(
  storeId: string,
): Promise<PosRegisterData> {
  const [store, rawCategories, rawItems, charges] = await Promise.all([
    prisma.store.findUnique({
      where: { id: storeId },
      select: {
        id: true,
        name: true,
        address: true,
        phone: true,
        whatsappChannel: true,
        whatsappTemplate: true,
      },
    }),
    prisma.category.findMany({
      where: { storeId },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        iconKey: true,
        colorTone: true,
        sortOrder: true,
      },
    }),
    prisma.menuItem.findMany({
      where: { storeId, isActive: true },
      orderBy: [
        { category: { sortOrder: "asc" } },
        { sortOrder: "asc" },
        { name: "asc" },
      ],
      select: {
        id: true,
        categoryId: true,
        name: true,
        description: true,
        priceIdr: true,
        pricingMode: true,
        weightUnit: true,
        imageUrl: true,
        isActive: true,
        sortOrder: true,
        category: {
          select: {
            name: true,
            iconKey: true,
            colorTone: true,
          },
        },
        variantGroups: {
          orderBy: { sortOrder: "asc" },
          select: {
            sortOrder: true,
            variantGroup: {
              select: {
                id: true,
                name: true,
                selectionRule: true,
                minSelect: true,
                maxSelect: true,
                sortOrder: true,
                options: {
                  orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
                  select: {
                    id: true,
                    variantGroupId: true,
                    name: true,
                    priceDeltaIdr: true,
                    sortOrder: true,
                  },
                },
              },
            },
          },
        },
      },
    }),
    getPosCharges(storeId),
  ]);

  const categories: PosCategory[] = rawCategories.map((cat) => ({
    id: cat.id,
    name: cat.name,
    iconKey: cat.iconKey,
    colorTone: cat.colorTone,
    sortOrder: cat.sortOrder,
  }));

  const menuItems: PosMenuItem[] = rawItems.map((item) => ({
    id: item.id,
    categoryId: item.categoryId,
    categoryName: item.category.name,
    categoryIconKey: item.category.iconKey,
    categoryColorTone: item.category.colorTone,
    name: item.name,
    description: item.description,
    priceIdr: item.priceIdr,
    pricingMode: item.pricingMode,
    weightUnit: item.weightUnit,
    imageUrl: item.imageUrl,
    isActive: item.isActive,
    sortOrder: item.sortOrder,
    variantGroups: item.variantGroups.map((link) => ({
      id: link.variantGroup.id,
      name: link.variantGroup.name,
      selectionRule: link.variantGroup.selectionRule,
      minSelect: link.variantGroup.minSelect,
      maxSelect: link.variantGroup.maxSelect,
      sortOrder: link.sortOrder,
      options: link.variantGroup.options.map((opt) => ({
        id: opt.id,
        variantGroupId: opt.variantGroupId,
        name: opt.name,
        priceDeltaIdr: opt.priceDeltaIdr,
        sortOrder: opt.sortOrder,
      })),
    })),
  }));

  return {
    store: store ?? {
      id: storeId,
      name: "Paman Kasir",
      address: "",
      phone: "",
      whatsappChannel: "WA_WEB",
      whatsappTemplate: "",
    },
    categories,
    menuItems,
    charges,
  };
}

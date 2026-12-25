import {
  AppLanguage,
  ChargePricingType,
  OrderStatus,
  OrderType,
  PaymentMethod,
  PrismaClient,
  PrintMode,
  SelectionRule,
  WhatsappChannel,
} from "@prisma/client";
import { hashPassword } from "../src/lib/password";
import {
  PERMISSIONS,
  seedStoreDefaultRoles,
} from "../src/lib/rbac/permissions";

const prisma = new PrismaClient();

const STORE_ID = "seed-store-kopi-co";
const SUPERADMIN_ID = "seed-user-superadmin";
const OWNER_ID = "seed-user-owner";
const CASHIER_ID = "seed-user-cashier";

const CAT_KOPI = "seed-cat-kopi";
const CAT_TEH = "seed-cat-teh";
const CAT_BAKERY = "seed-cat-bakery";

const VG_SIZE = "seed-vg-ukuran-gelas";
const VG_MILK = "seed-vg-pilihan-susu";
const VG_SUGAR = "seed-vg-tingkat-gula";

const CHG_PB1 = "seed-charge-pb1";
const CHG_SERVICE = "seed-charge-service";
const CHG_PACKAGING = "seed-charge-packaging";
const CHG_DELIVERY = "seed-charge-delivery";

const MIN_SEED_PASSWORD_LENGTH = 8;

function assertValidSeedPassword(name: string, password: string): void {
  if (password.length < MIN_SEED_PASSWORD_LENGTH) {
    throw new Error(
      `${name} must be at least ${MIN_SEED_PASSWORD_LENGTH} characters.`,
    );
  }
}

function resolveSeedSuperAdminCredentials() {
  const email = (
    process.env.SEED_SUPERADMIN_EMAIL ?? "admin@pamankasir.id"
  ).toLowerCase();
  const envPassword = process.env.SEED_SUPERADMIN_PASSWORD;

  if (envPassword) {
    assertValidSeedPassword("SEED_SUPERADMIN_PASSWORD", envPassword);
    return { email, password: envPassword };
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "SEED_SUPERADMIN_PASSWORD must be set when running seed in production.",
    );
  }

  console.warn(
    "[seed] Using default dev password for Super Admin (set SEED_SUPERADMIN_PASSWORD to override).",
  );
  return { email, password: "admin123" };
}

function resolveSeedCashierCredentials() {
  const email = (
    process.env.SEED_CASHIER_EMAIL ?? "staff@kopidanco.id"
  ).toLowerCase();
  const envPassword = process.env.SEED_CASHIER_PASSWORD;

  if (envPassword) {
    assertValidSeedPassword("SEED_CASHIER_PASSWORD", envPassword);
    return { email, password: envPassword };
  }

  // Skip sample cashier account in production unless explicitly configured
  if (process.env.NODE_ENV === "production") {
    return null;
  }

  console.warn(
    "[seed] Using default dev password for sample Cashier (set SEED_CASHIER_PASSWORD to override).",
  );
  return { email, password: "staff123" };
}

function resolveSeedOwnerCredentials() {
  const email = (
    process.env.SEED_OWNER_EMAIL ?? "kasir@kopidanco.id"
  ).toLowerCase();
  const envPassword = process.env.SEED_OWNER_PASSWORD;

  if (envPassword) {
    assertValidSeedPassword("SEED_OWNER_PASSWORD", envPassword);
    return { email, password: envPassword };
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "SEED_OWNER_PASSWORD must be set when running seed in production.",
    );
  }

  console.warn(
    "[seed] Using default dev password for sample Owner (set SEED_OWNER_PASSWORD to override).",
  );
  return { email, password: "kopidanco123" };
}

function wibTodayAt(hours: number, minutes: number): Date {
  // Construct timestamp relative to today's date in Asia/Jakarta (+07:00)
  const now = new Date();
  const datePart = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  const hh = String(hours).padStart(2, "0");
  const mm = String(minutes).padStart(2, "0");
  return new Date(`${datePart}T${hh}:${mm}:00+07:00`);
}

async function main() {
  const superAdminCreds = resolveSeedSuperAdminCredentials();
  const ownerCreds = resolveSeedOwnerCredentials();
  const cashierCreds = resolveSeedCashierCredentials();

  const [superAdminPasswordHash, ownerPasswordHash, cashierPasswordHash] =
    await Promise.all([
      hashPassword(superAdminCreds.password),
      hashPassword(ownerCreds.password),
      cashierCreds
        ? hashPassword(cashierCreds.password)
        : Promise.resolve(null),
    ]);

  // 0. Canonical Permissions Catalog
  for (const perm of PERMISSIONS) {
    await prisma.permission.upsert({
      where: { code: perm.code },
      update: {
        name: perm.name,
        module: perm.module,
      },
      create: {
        code: perm.code,
        name: perm.name,
        module: perm.module,
      },
    });
  }

  // 1. Platform Super Admin (zero StoreMembership rows; do not overwrite passwordHash on re-seed)
  const existingSuperAdmin = await prisma.user.findUnique({
    where: { email: superAdminCreds.email },
    select: { id: true, membership: { select: { storeId: true } } },
  });
  if (existingSuperAdmin?.membership) {
    throw new Error(
      `Cannot seed Super Admin email "${superAdminCreds.email}": already belongs to store "${existingSuperAdmin.membership.storeId}".`,
    );
  }
  await prisma.user.upsert({
    where: { email: superAdminCreds.email },
    update: {
      name: "Platform Super Admin",
      isSuperAdmin: true,
      isActive: true,
    },
    create: {
      id: SUPERADMIN_ID,
      name: "Platform Super Admin",
      email: superAdminCreds.email,
      passwordHash: superAdminPasswordHash,
      isSuperAdmin: true,
      isActive: true,
    },
  });

  // 2. Store (omit lastOrderSeq on update so existing order sequences never rewind;
  // step 7 reconciles it upward against existing #ORD-NNN rows after sample orders seed)
  await prisma.store.upsert({
    where: { id: STORE_ID },
    update: {
      name: "Kopi & Co.",
      address: "Jl. Senopati No. 45, Jakarta Selatan",
      phone: "+62 812-3456-7890",
      isActive: true,
    },
    create: {
      id: STORE_ID,
      name: "Kopi & Co.",
      address: "Jl. Senopati No. 45, Jakarta Selatan",
      phone: "+62 812-3456-7890",
      lastOrderSeq: 18,
      isActive: true,
      whatsappChannel: WhatsappChannel.WA_WEB,
      whatsappTemplate:
        "Terima kasih telah memesan di Kopi & Co.!\nTransfer BCA 1234567890 a.n. Kopi & Co.",
      language: AppLanguage.ID,
      printMode: PrintMode.BROWSER_58MM,
    },
  });

  // 2b. Default Store System Roles (Owner & Cashier)
  const { ownerRoleId, cashierRoleId } = await prisma.$transaction((tx) =>
    seedStoreDefaultRoles(tx, STORE_ID),
  );

  // 2c. Owner user + membership + OWNER role (refuse to reassign/demote existing cross-store or superadmin user)
  const existingOwner = await prisma.user.findUnique({
    where: { email: ownerCreds.email },
    select: {
      id: true,
      isSuperAdmin: true,
      membership: { select: { storeId: true } },
    },
  });
  if (
    existingOwner &&
    (existingOwner.isSuperAdmin ||
      (existingOwner.membership &&
        existingOwner.membership.storeId !== STORE_ID))
  ) {
    throw new Error(
      `Cannot seed Owner email "${ownerCreds.email}": already assigned to another role or store.`,
    );
  }
  const owner = await prisma.user.upsert({
    where: { email: ownerCreds.email },
    update: {
      name: "Kasir Kopi & Co.",
      isSuperAdmin: false,
      isActive: true,
    },
    create: {
      id: OWNER_ID,
      name: "Kasir Kopi & Co.",
      email: ownerCreds.email,
      passwordHash: ownerPasswordHash,
      isSuperAdmin: false,
      isActive: true,
    },
  });

  await prisma.storeMembership.upsert({
    where: { userId: owner.id },
    update: {
      storeId: STORE_ID,
      isActive: true,
    },
    create: {
      storeId: STORE_ID,
      userId: owner.id,
      isActive: true,
    },
  });

  await prisma.userStoreRole.upsert({
    where: {
      storeId_userId_roleId: {
        storeId: STORE_ID,
        userId: owner.id,
        roleId: ownerRoleId,
      },
    },
    update: {},
    create: {
      storeId: STORE_ID,
      userId: owner.id,
      roleId: ownerRoleId,
    },
  });

  // 2d. Sample Cashier user for QA (dev or when SEED_CASHIER_PASSWORD is provided)
  if (cashierCreds && cashierPasswordHash) {
    const existingCashier = await prisma.user.findUnique({
      where: { email: cashierCreds.email },
      select: {
        id: true,
        isSuperAdmin: true,
        membership: { select: { storeId: true } },
      },
    });
    if (
      existingCashier &&
      (existingCashier.isSuperAdmin ||
        (existingCashier.membership &&
          existingCashier.membership.storeId !== STORE_ID))
    ) {
      throw new Error(
        `Cannot seed Cashier email "${cashierCreds.email}": already assigned to another role or store.`,
      );
    }
    const cashier = await prisma.user.upsert({
      where: { email: cashierCreds.email },
      update: {
        name: "Staff Kopi & Co.",
        isSuperAdmin: false,
        isActive: true,
      },
      create: {
        id: CASHIER_ID,
        name: "Staff Kopi & Co.",
        email: cashierCreds.email,
        passwordHash: cashierPasswordHash,
        isSuperAdmin: false,
        isActive: true,
      },
    });

    await prisma.storeMembership.upsert({
      where: { userId: cashier.id },
      update: {
        storeId: STORE_ID,
        isActive: true,
      },
      create: {
        storeId: STORE_ID,
        userId: cashier.id,
        isActive: true,
      },
    });

    await prisma.userStoreRole.upsert({
      where: {
        storeId_userId_roleId: {
          storeId: STORE_ID,
          userId: cashier.id,
          roleId: cashierRoleId,
        },
      },
      update: {},
      create: {
        storeId: STORE_ID,
        userId: cashier.id,
        roleId: cashierRoleId,
      },
    });
  }

  // 3. Categories
  const categories = [
    {
      id: CAT_KOPI,
      name: "Kopi",
      iconKey: "coffee",
      colorTone: "coffee",
      sortOrder: 1,
    },
    {
      id: CAT_TEH,
      name: "Teh",
      iconKey: "leaf",
      colorTone: "tea",
      sortOrder: 2,
    },
    {
      id: CAT_BAKERY,
      name: "Roti & Kue",
      iconKey: "croissant",
      colorTone: "bakery",
      sortOrder: 3,
    },
  ];

  for (const cat of categories) {
    await prisma.category.upsert({
      where: { id: cat.id },
      update: {
        name: cat.name,
        iconKey: cat.iconKey,
        colorTone: cat.colorTone,
        sortOrder: cat.sortOrder,
      },
      create: {
        ...cat,
        storeId: STORE_ID,
      },
    });
  }

  // 4. Variant Groups & Options
  const variantGroups = [
    {
      id: VG_SIZE,
      name: "Ukuran Gelas",
      selectionRule: SelectionRule.REQUIRED_SINGLE,
      minSelect: 1,
      maxSelect: 1,
      sortOrder: 1,
      options: [
        {
          id: "seed-vo-size-reg",
          name: "Regular",
          priceDeltaIdr: 0,
          sortOrder: 1,
        },
        {
          id: "seed-vo-size-lrg",
          name: "Large",
          priceDeltaIdr: 6000,
          sortOrder: 2,
        },
      ],
    },
    {
      id: VG_MILK,
      name: "Pilihan Susu",
      selectionRule: SelectionRule.OPTIONAL_SINGLE,
      minSelect: 0,
      maxSelect: 1,
      sortOrder: 2,
      options: [
        {
          id: "seed-vo-milk-full",
          name: "Full Cream",
          priceDeltaIdr: 0,
          sortOrder: 1,
        },
        {
          id: "seed-vo-milk-oat",
          name: "Oat Milk",
          priceDeltaIdr: 8000,
          sortOrder: 2,
        },
        {
          id: "seed-vo-milk-soy",
          name: "Soy Milk",
          priceDeltaIdr: 6000,
          sortOrder: 3,
        },
      ],
    },
    {
      id: VG_SUGAR,
      name: "Tingkat Gula",
      selectionRule: SelectionRule.OPTIONAL_SINGLE,
      minSelect: 0,
      maxSelect: 1,
      sortOrder: 3,
      options: [
        {
          id: "seed-vo-sugar-norm",
          name: "Normal",
          priceDeltaIdr: 0,
          sortOrder: 1,
        },
        {
          id: "seed-vo-sugar-less",
          name: "Less Sugar",
          priceDeltaIdr: 0,
          sortOrder: 2,
        },
        {
          id: "seed-vo-sugar-no",
          name: "No Sugar",
          priceDeltaIdr: 0,
          sortOrder: 3,
        },
      ],
    },
  ];

  for (const vg of variantGroups) {
    await prisma.variantGroup.upsert({
      where: { id: vg.id },
      update: {
        name: vg.name,
        selectionRule: vg.selectionRule,
        minSelect: vg.minSelect,
        maxSelect: vg.maxSelect,
        sortOrder: vg.sortOrder,
      },
      create: {
        id: vg.id,
        storeId: STORE_ID,
        name: vg.name,
        selectionRule: vg.selectionRule,
        minSelect: vg.minSelect,
        maxSelect: vg.maxSelect,
        sortOrder: vg.sortOrder,
      },
    });

    for (const opt of vg.options) {
      await prisma.variantOption.upsert({
        where: { id: opt.id },
        update: {
          name: opt.name,
          priceDeltaIdr: opt.priceDeltaIdr,
          sortOrder: opt.sortOrder,
        },
        create: {
          ...opt,
          variantGroupId: vg.id,
        },
      });
    }
  }

  // 5. Menu Items (9 active + 1 inactive)
  const menuItems = [
    {
      id: "seed-item-kopi-susu",
      categoryId: CAT_KOPI,
      name: "Kopi Susu Gula Aren",
      description: "Espresso ganda, susu segar, dan gula aren organik.",
      priceIdr: 28000,
      isActive: true,
      variantGroupIds: [VG_SIZE, VG_MILK, VG_SUGAR],
    },
    {
      id: "seed-item-americano",
      categoryId: CAT_KOPI,
      name: "Americano",
      description: "Espresso house blend dengan air panas atau es.",
      priceIdr: 22000,
      isActive: true,
      variantGroupIds: [VG_SIZE, VG_SUGAR],
    },
    {
      id: "seed-item-cappuccino",
      categoryId: CAT_KOPI,
      name: "Cappuccino",
      description: "Espresso dengan steam milk dan foam lembut.",
      priceIdr: 30000,
      isActive: true,
      variantGroupIds: [VG_SIZE, VG_MILK, VG_SUGAR],
    },
    {
      id: "seed-item-caramel-latte",
      categoryId: CAT_KOPI,
      name: "Caramel Latte",
      description: "Latte creamy dengan sirup karamel panggang.",
      priceIdr: 34000,
      isActive: true,
      variantGroupIds: [VG_SIZE, VG_MILK, VG_SUGAR],
    },
    {
      id: "seed-item-matcha-latte",
      categoryId: CAT_TEH,
      name: "Matcha Latte",
      description: "Matcha Uji Jepang dengan susu segar.",
      priceIdr: 32000,
      isActive: true,
      variantGroupIds: [VG_SIZE, VG_MILK, VG_SUGAR],
    },
    {
      id: "seed-item-lemon-tea",
      categoryId: CAT_TEH,
      name: "Iced Lemon Tea",
      description: "Teh hitam dingin dengan perasan lemon segar.",
      priceIdr: 20000,
      isActive: true,
      variantGroupIds: [VG_SIZE, VG_SUGAR],
    },
    {
      id: "seed-item-lychee-tea",
      categoryId: CAT_TEH,
      name: "Lychee Tea",
      description: "Teh melati segar dengan buah leci utuh.",
      priceIdr: 24000,
      isActive: true,
      variantGroupIds: [VG_SIZE, VG_SUGAR],
    },
    {
      id: "seed-item-croissant",
      categoryId: CAT_BAKERY,
      name: "Croissant Butter",
      description: "Croissant renyah berlapis mentega Prancis.",
      priceIdr: 25000,
      isActive: true,
      variantGroupIds: [],
    },
    {
      id: "seed-item-choco-muffin",
      categoryId: CAT_BAKERY,
      name: "Choco Muffin",
      description: "Muffin cokelat lembut dengan choco chips.",
      priceIdr: 22000,
      isActive: true,
      variantGroupIds: [],
    },
    {
      id: "seed-item-cinnamon-roll",
      categoryId: CAT_BAKERY,
      name: "Cinnamon Roll",
      description: "Roti gulung kayu manis dengan cream cheese frosting.",
      priceIdr: 26000,
      isActive: false,
      variantGroupIds: [],
    },
  ];

  for (const item of menuItems) {
    await prisma.menuItem.upsert({
      where: { id: item.id },
      update: {
        categoryId: item.categoryId,
        name: item.name,
        description: item.description,
        priceIdr: item.priceIdr,
        isActive: item.isActive,
      },
      create: {
        id: item.id,
        storeId: STORE_ID,
        categoryId: item.categoryId,
        name: item.name,
        description: item.description,
        priceIdr: item.priceIdr,
        isActive: item.isActive,
      },
    });

    await prisma.menuItemVariantGroup.deleteMany({
      where: { menuItemId: item.id },
    });

    for (const [idx, vgId] of item.variantGroupIds.entries()) {
      await prisma.menuItemVariantGroup.create({
        data: {
          menuItemId: item.id,
          variantGroupId: vgId,
          sortOrder: idx + 1,
        },
      });
    }
  }

  // 6. Additional Charges
  const charges = [
    {
      id: CHG_PB1,
      name: "Pajak (PB1)",
      pricingType: ChargePricingType.PERCENTAGE,
      value: 10,
      autoApply: true,
      isActive: true,
      sortOrder: 1,
    },
    {
      id: CHG_SERVICE,
      name: "Biaya Layanan",
      pricingType: ChargePricingType.PERCENTAGE,
      value: 5,
      autoApply: true,
      isActive: true,
      sortOrder: 2,
    },
    {
      id: CHG_PACKAGING,
      name: "Biaya Kemasan",
      pricingType: ChargePricingType.FIXED,
      value: 2000,
      autoApply: false,
      isActive: true,
      sortOrder: 3,
    },
    {
      id: CHG_DELIVERY,
      name: "Ongkir",
      pricingType: ChargePricingType.OPEN,
      value: 0,
      autoApply: false,
      isActive: true,
      sortOrder: 4,
    },
  ];

  for (const chg of charges) {
    await prisma.additionalCharge.upsert({
      where: { id: chg.id },
      update: {
        name: chg.name,
        pricingType: chg.pricingType,
        value: chg.value,
        autoApply: chg.autoApply,
        isActive: chg.isActive,
        sortOrder: chg.sortOrder,
      },
      create: {
        ...chg,
        storeId: STORE_ID,
      },
    });
  }

  // 7. Sample Completed Orders (#ORD-014 - #ORD-018)
  const sampleOrders = [
    {
      id: "seed-order-014",
      orderNumber: "#ORD-014",
      orderType: OrderType.DINE_IN,
      customerName: "Rina",
      note: "",
      paymentMethod: PaymentMethod.QRIS,
      discountIdr: 0,
      cashReceivedIdr: null,
      changeDueIdr: null,
      createdAt: wibTodayAt(9, 15),
      items: [
        {
          menuItemId: "seed-item-americano",
          itemName: "Americano",
          unitPriceIdr: 22000,
          variantSummary: "Regular",
          itemNote: "Es sedikit",
          qty: 1,
        },
        {
          menuItemId: "seed-item-croissant",
          itemName: "Croissant Butter",
          unitPriceIdr: 25000,
          variantSummary: "",
          itemNote: "",
          qty: 1,
        },
      ],
      packagingFee: 0,
    },
    {
      id: "seed-order-015",
      orderNumber: "#ORD-015",
      orderType: OrderType.TAKEAWAY,
      customerName: "Budi",
      note: "Pakai kantong kertas",
      paymentMethod: PaymentMethod.CASH,
      discountIdr: 0,
      cashReceivedIdr: 100000,
      changeDueIdr: null, // calculated below
      createdAt: wibTodayAt(10, 5),
      items: [
        {
          menuItemId: "seed-item-kopi-susu",
          itemName: "Kopi Susu Gula Aren",
          unitPriceIdr: 34000,
          variantSummary: "Large, Less Sugar",
          itemNote: "",
          qty: 2,
        },
      ],
      packagingFee: 2000,
    },
    {
      id: "seed-order-016",
      orderNumber: "#ORD-016",
      orderType: OrderType.DINE_IN,
      customerName: "Sari",
      note: "Meja 4",
      paymentMethod: PaymentMethod.CARD,
      discountIdr: 5000,
      cashReceivedIdr: null,
      changeDueIdr: null,
      createdAt: wibTodayAt(11, 22),
      items: [
        {
          menuItemId: "seed-item-matcha-latte",
          itemName: "Matcha Latte",
          unitPriceIdr: 40000,
          variantSummary: "Regular, Oat Milk",
          itemNote: "",
          qty: 1,
        },
        {
          menuItemId: "seed-item-choco-muffin",
          itemName: "Choco Muffin",
          unitPriceIdr: 22000,
          variantSummary: "",
          itemNote: "Hangatkan",
          qty: 1,
        },
      ],
      packagingFee: 0,
    },
    {
      id: "seed-order-017",
      orderNumber: "#ORD-017",
      orderType: OrderType.TAKEAWAY,
      customerName: "Dimas",
      note: "",
      paymentMethod: PaymentMethod.QRIS,
      discountIdr: 0,
      cashReceivedIdr: null,
      changeDueIdr: null,
      createdAt: wibTodayAt(12, 48),
      items: [
        {
          menuItemId: "seed-item-lychee-tea",
          itemName: "Lychee Tea",
          unitPriceIdr: 24000,
          variantSummary: "Regular",
          itemNote: "",
          qty: 2,
        },
      ],
      packagingFee: 2000,
    },
    {
      id: "seed-order-018",
      orderNumber: "#ORD-018",
      orderType: OrderType.DINE_IN,
      customerName: "Andi",
      note: "Meja 2",
      paymentMethod: PaymentMethod.CASH,
      discountIdr: 0,
      cashReceivedIdr: 150000,
      changeDueIdr: null, // calculated below
      createdAt: wibTodayAt(14, 10),
      items: [
        {
          menuItemId: "seed-item-caramel-latte",
          itemName: "Caramel Latte",
          unitPriceIdr: 40000,
          variantSummary: "Large, Less Sugar",
          itemNote: "",
          qty: 1,
        },
        {
          menuItemId: "seed-item-cappuccino",
          itemName: "Cappuccino",
          unitPriceIdr: 36000,
          variantSummary: "Regular, Soy Milk",
          itemNote: "",
          qty: 1,
        },
        {
          menuItemId: "seed-item-croissant",
          itemName: "Croissant Butter",
          unitPriceIdr: 25000,
          variantSummary: "",
          itemNote: "",
          qty: 1,
        },
      ],
      packagingFee: 0,
    },
  ];

  for (const order of sampleOrders) {
    const subtotalIdr = order.items.reduce(
      (sum, item) => sum + item.unitPriceIdr * item.qty,
      0,
    );
    const taxableBase = Math.max(0, subtotalIdr - order.discountIdr);
    const serviceAmount = Math.round(taxableBase * 0.05);
    const pb1Amount = Math.round(taxableBase * 0.1);
    const chargesTotalIdr = serviceAmount + pb1Amount + order.packagingFee;
    const grandTotalIdr = taxableBase + chargesTotalIdr;
    const changeDueIdr =
      order.paymentMethod === PaymentMethod.CASH &&
      order.cashReceivedIdr !== null
        ? order.cashReceivedIdr - grandTotalIdr
        : null;

    await prisma.order.upsert({
      where: { id: order.id },
      update: {
        orderNumber: order.orderNumber,
        orderType: order.orderType,
        customerName: order.customerName,
        note: order.note,
        subtotalIdr,
        discountIdr: order.discountIdr,
        chargesTotalIdr,
        grandTotalIdr,
        paymentMethod: order.paymentMethod,
        cashReceivedIdr: order.cashReceivedIdr,
        changeDueIdr,
        status: OrderStatus.PAID,
        createdById: owner?.id ?? null,
        createdAt: order.createdAt,
      },
      create: {
        id: order.id,
        storeId: STORE_ID,
        orderNumber: order.orderNumber,
        orderType: order.orderType,
        customerName: order.customerName,
        note: order.note,
        subtotalIdr,
        discountIdr: order.discountIdr,
        chargesTotalIdr,
        grandTotalIdr,
        paymentMethod: order.paymentMethod,
        cashReceivedIdr: order.cashReceivedIdr,
        changeDueIdr,
        status: OrderStatus.PAID,
        createdById: owner?.id ?? null,
        createdAt: order.createdAt,
      },
    });

    await prisma.orderItem.deleteMany({ where: { orderId: order.id } });
    for (const item of order.items) {
      await prisma.orderItem.create({
        data: {
          orderId: order.id,
          menuItemId: item.menuItemId,
          itemName: item.itemName,
          unitPriceIdr: item.unitPriceIdr,
          variantSummary: item.variantSummary,
          itemNote: item.itemNote,
          qty: item.qty,
          lineTotalIdr: item.unitPriceIdr * item.qty,
        },
      });
    }

    await prisma.orderCharge.deleteMany({ where: { orderId: order.id } });
    const orderCharges: Array<{
      chargeId: string;
      chargeName: string;
      pricingType: ChargePricingType;
      rateOrValue: number;
      amountIdr: number;
    }> = [
      {
        chargeId: CHG_PB1,
        chargeName: "Pajak (PB1)",
        pricingType: ChargePricingType.PERCENTAGE,
        rateOrValue: 10,
        amountIdr: pb1Amount,
      },
      {
        chargeId: CHG_SERVICE,
        chargeName: "Biaya Layanan",
        pricingType: ChargePricingType.PERCENTAGE,
        rateOrValue: 5,
        amountIdr: serviceAmount,
      },
    ];
    if (order.packagingFee > 0) {
      orderCharges.push({
        chargeId: CHG_PACKAGING,
        chargeName: "Biaya Kemasan",
        pricingType: ChargePricingType.FIXED,
        rateOrValue: 2000,
        amountIdr: order.packagingFee,
      });
    }

    for (const chg of orderCharges) {
      await prisma.orderCharge.create({
        data: {
          orderId: order.id,
          ...chg,
        },
      });
    }
  }

  // Ensure lastOrderSeq never lags behind existing #ORD-NNN orders (and never rewinds).
  await prisma.$executeRaw`
    UPDATE "Store"
    SET "lastOrderSeq" = GREATEST(
      "lastOrderSeq",
      COALESCE(
        (
          SELECT MAX(CAST(substring("orderNumber" FROM '^#ORD-([0-9]{1,9})$') AS INTEGER))
          FROM "Order"
          WHERE "storeId" = ${STORE_ID}
            AND "orderNumber" ~ '^#ORD-[0-9]{1,9}$'
        ),
        0
      )
    )
    WHERE "id" = ${STORE_ID}
  `;

  console.log(
    `Seed complete: SuperAdmin (${superAdminCreds.email}), Kopi & Co. Owner (${ownerCreds.email})${cashierCreds ? `, Cashier (${cashierCreds.email})` : ""}, ${PERMISSIONS.length} permissions, 3 categories, 10 menu items, 3 variant groups, 4 charges, 5 sample orders.`,
  );
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

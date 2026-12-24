import type {
  PosChargePricingType,
  PrintMode,
  WhatsappChannel,
} from "@/lib/pos/types";

export interface StoreProfileDto {
  id: string;
  name: string;
  address: string;
  phone: string;
}

export interface StorePrinterDto extends StoreProfileDto {
  printMode: PrintMode;
}

export interface StoreWhatsappDto {
  id: string;
  name: string;
  address: string;
  phone: string;
  whatsappChannel: WhatsappChannel;
  whatsappTemplate: string;
}

export interface AdditionalChargeAdminDto {
  id: string;
  name: string;
  pricingType: PosChargePricingType;
  value: number;
  autoApply: boolean;
  isActive: boolean;
  sortOrder: number;
  orderChargeCount: number;
}

export interface ChargesAdminData {
  storeName: string;
  charges: AdditionalChargeAdminDto[];
}

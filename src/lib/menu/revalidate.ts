import { revalidatePath } from "next/cache";

export function revalidateCatalogPaths(): void {
  revalidatePath("/kasir");
  revalidatePath("/menu");
  revalidatePath("/menu/kategori");
  revalidatePath("/menu/varian");
}

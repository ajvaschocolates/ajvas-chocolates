import { getAllAdminCategories } from "@/lib/supabase/admin-catalog";
import { getInStockAdminGiftBoxes } from "@/lib/supabase/gift-boxes";
import ProductFormClient from "@/components/admin/ProductFormClient";

export const dynamic = "force-dynamic";

export default async function NewProductPage() {
  const [categories, availableGiftBoxes] = await Promise.all([
    getAllAdminCategories(),
    getInStockAdminGiftBoxes(),
  ]);

  return (
    <ProductFormClient
      mode="create"
      categories={categories}
      availableGiftBoxes={availableGiftBoxes}
      initialGiftBoxIds={[]}
    />
  );
}

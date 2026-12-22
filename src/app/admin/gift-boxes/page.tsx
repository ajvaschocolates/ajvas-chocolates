import { getAllAdminGiftBoxes } from "@/lib/supabase/gift-boxes";
import GiftBoxManagerClient from "@/components/admin/GiftBoxManagerClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Gift Boxes Inventory | Admin Portal",
};

export default async function AdminGiftBoxesPage() {
  const giftBoxes = await getAllAdminGiftBoxes();

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full">
      <GiftBoxManagerClient initialGiftBoxes={giftBoxes} />
    </div>
  );
}

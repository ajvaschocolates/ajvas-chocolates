export interface GiftBox {
  id: string;
  name: string;
  image_url: string;
  image_public_id?: string | null;
  is_in_stock: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface GiftBoxWithUsage extends GiftBox {
  assigned_product_count: number;
}

export interface SelectedGiftBox {
  id: string;
  name: string;
  imageUrl: string;
}

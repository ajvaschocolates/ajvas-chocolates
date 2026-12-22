import type { SelectedGiftBox } from "./gift-box";

export interface CartItem {
  productId: string;
  slug: string;
  name: string;
  unitPrice: number;
  discountedUnitPrice?: number;
  quantity: number;
  weightGrams: number;
  showWeight?: boolean;
  lengthCm?: number | null;
  widthCm?: number | null;
  heightCm?: number | null;
  imageUrl?: string;
  categoryName?: string;
  customization?: string;
  customDescription?: string;
  giftBox?: SelectedGiftBox;
}

export interface CartContextValue {
  items: CartItem[];
  totalItemsCount: number;
  subtotal: number;
  isHydrated: boolean;
  addItem: (
    product: {
      id: string;
      slug: string;
      name: string;
      price: number;
      discount_type: "none" | "percentage" | "fixed";
      discount_value: number;
      weight_grams: number;
      show_weight?: boolean;
      length_cm?: number | null;
      width_cm?: number | null;
      height_cm?: number | null;
      images?: Array<{ image_url: string }>;
      category?: { name: string } | null;
    },
    quantity?: number,
    customization?: string,
    customDescription?: string,
    giftBox?: SelectedGiftBox
  ) => void;
  removeItem: (
    productId: string,
    customization?: string,
    customDescription?: string,
    giftBoxId?: string
  ) => void;
  updateQuantity: (
    productId: string,
    quantity: number,
    customization?: string,
    customDescription?: string,
    giftBoxId?: string
  ) => void;
  setBuyNowItem: (
    product: {
      id: string;
      slug: string;
      name: string;
      price: number;
      discount_type: "none" | "percentage" | "fixed";
      discount_value: number;
      weight_grams: number;
      show_weight?: boolean;
      length_cm?: number | null;
      width_cm?: number | null;
      height_cm?: number | null;
      images?: Array<{ image_url: string }>;
      category?: { name: string } | null;
    },
    quantity?: number,
    customization?: string,
    customDescription?: string,
    giftBox?: SelectedGiftBox
  ) => void;
  buyNowItem: CartItem | null;
  lastAddedItem: CartItem | null;
  clearLastAddedItem: () => void;
  clearCart: () => void;
}

export type ProductType = "single" | "combo";
export type PackSize = "100g" | "250g" | "500g" | "1kg";

export type Product = {
  id: string;
  name: string;
  slug: string;
  type: ProductType;
  short_description: string;
  photo_url: string | null;
  prices: Record<PackSize, number>;
};

export type Review = {
  id: string;
  customer_name: string;
  rating: number;
  body: string;
  created_at: string;
};

export type ReviewCreate = {
  customer_name: string;
  rating: number;
  body: string;
};

export const PACK_SIZES: { value: PackSize; label: string }[] = [
  { value: "100g", label: "100 g" },
  { value: "250g", label: "250 g" },
  { value: "500g", label: "500 g" },
  { value: "1kg", label: "1 kg" },
];

export type OrderItemCreate = {
  product_id: string;
  size: PackSize;
  quantity: number;
};

export type OrderCreate = {
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  delivery_address: string;
  pin_code: string;
  remarks?: string | null;
  items: OrderItemCreate[];
};

export type OrderItem = {
  product_id: string | null;
  product_name: string;
  product_type: ProductType;
  size: PackSize;
  unit_price_inr: number;
  quantity: number;
  line_total_inr: number;
};

export type OrderStatus =
  | "new"
  | "confirmed"
  | "packed"
  | "out_for_delivery"
  | "delivered"
  | "cancelled";

export type Order = {
  id: string;
  order_number: string;
  status: OrderStatus;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  delivery_address: string;
  pin_code: string;
  remarks: string | null;
  subtotal_inr: number;
  delivery_inr: number;
  total_inr: number;
  items: OrderItem[];
};

export type AdminOrder = Order & {
  created_at: string;
};

export type OrderListItem = {
  id: string;
  order_number: string;
  customer_name: string;
  total_inr: number;
  status: OrderStatus;
  created_at: string;
};

export type Overview = {
  new_orders: number;
  in_progress: number;
  delivered: number;
  delivered_sales_inr: number;
  recent_orders: OrderListItem[];
};

export type AdminProduct = Product & {
  is_visible: boolean;
};

export type ProductWrite = {
  name: string;
  type: ProductType;
  short_description: string;
  photo_url: string | null;
  is_visible: boolean;
  prices: Record<PackSize, number>;
};

export type AdminReview = Review & {
  is_approved: boolean;
};

export type ReviewFilter = "all" | "shown" | "hidden";

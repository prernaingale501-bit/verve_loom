export type UserRole = 'customer' | 'vendor' | 'admin';
export type VendorStatus = 'pending' | 'approved' | 'rejected' | 'suspended' | 'info_requested';
export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'processing'
  | 'packed'
  | 'shipped'
  | 'delivered'
  | 'cancelled'
  | 'returned'
  | 'refunded';

export interface Profile {
  id: string;
  role: UserRole;
  full_name: string;
  email: string;
  phone: string | null;
  avatar_url: string | null;
  date_of_birth: string | null;
  gender: string | null;
  is_active: boolean;
  created_at: string;
}

export interface Vendor {
  id: string;
  user_id: string;
  status: VendorStatus;
  rejection_reason: string | null;
  admin_notes: string | null;
  commission_rate: number | null;
  approved_at: string | null;
  created_at: string;
}

export interface Store {
  id: string;
  vendor_id: string;
  name: string;
  slug: string;
  description: string | null;
  logo_url: string | null;
  banner_url: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  pin_code: string | null;
  is_active: boolean;
  is_featured: boolean;
  rating_avg: number;
  total_sales: number;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  image_url: string | null;
  commission_rate: number | null;
  is_visible: boolean;
  display_order: number;
}

export interface Subcategory {
  id: string;
  category_id: string;
  name: string;
  slug: string;
  description: string | null;
  image_url: string | null;
  is_visible: boolean;
  display_order: number;
}

export interface Brand {
  id: string;
  name: string;
  slug: string;
  logo_url: string | null;
  description: string | null;
  is_featured: boolean;
  is_active: boolean;
}

export interface ProductImage {
  id: string;
  product_id: string;
  image_url: string;
  alt_text: string | null;
  display_order: number;
  is_primary: boolean;
}

export interface ProductVariant {
  id: string;
  product_id: string;
  size: string;
  color_name: string;
  color_hex: string;
  sku: string;
  price_override: number | null;
  stock_qty: number;
  is_active: boolean;
}

export interface Product {
  id: string;
  vendor_id: string;
  store_id: string;
  category_id: string;
  subcategory_id: string | null;
  brand_id: string | null;
  name: string;
  slug: string;
  description: string;
  specifications: Record<string, string>;
  price: number;
  sale_price: number | null;
  sku: string;
  is_published: boolean;
  is_featured: boolean;
  is_trending: boolean;
  is_new_arrival: boolean;
  is_bestseller: boolean;
  approval_status: 'pending' | 'approved' | 'rejected';
  rejection_reason: string | null;
  rating_avg: number;
  review_count: number;
  sales_count: number;
  created_at: string;
  categories?: Category;
  brands?: Brand;
  stores?: Store;
  product_images?: ProductImage[];
  product_variants?: ProductVariant[];
}

export interface Address {
  id: string;
  user_id: string;
  label: string;
  full_name: string;
  phone: string;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  pin_code: string;
  country: string;
  is_default: boolean;
}

export interface CartItem {
  id?: string;
  product_id: string;
  variant_id: string | null;
  quantity: number;
  selected_size: string;
  selected_color: string;
  product: Product;
}

export interface WebsiteSettings {
  id: string;
  site_name: string;
  logo_url: string | null;
  favicon_url: string | null;
  contact_email: string;
  contact_phone: string;
  contact_address: string;
  social_links: Record<string, string>;
  default_commission_rate: number;
  flat_shipping_fee: number;
  free_shipping_threshold: number;
  tax_rate: number;
  return_policy: string;
  terms_conditions: string;
  privacy_policy: string;
}

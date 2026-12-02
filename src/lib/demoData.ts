import type { Brand, Category, Product, Store } from '@/types/database';

export const demoCategories: Category[] = [
  { id: 'cat-women', name: 'Women', slug: 'women', description: null, image_url: 'https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=800&q=85', commission_rate: 10, is_visible: true, display_order: 1 },
  { id: 'cat-men', name: 'Men', slug: 'men', description: null, image_url: 'https://images.unsplash.com/photo-1617137968427-85924c800a22?auto=format&fit=crop&w=800&q=85', commission_rate: 10, is_visible: true, display_order: 2 },
  { id: 'cat-footwear', name: 'Footwear', slug: 'footwear', description: null, image_url: 'https://images.unsplash.com/photo-1543163521-1bf539c55dd2?auto=format&fit=crop&w=800&q=85', commission_rate: 10, is_visible: true, display_order: 3 },
  { id: 'cat-beauty', name: 'Beauty', slug: 'beauty', description: null, image_url: 'https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&w=800&q=85', commission_rate: 10, is_visible: true, display_order: 4 },
  { id: 'cat-home', name: 'Home', slug: 'home', description: null, image_url: 'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=800&q=85', commission_rate: 10, is_visible: true, display_order: 5 },
];

export const demoBrands: Brand[] = [
  { id: 'brand-1', name: 'Aaranya', slug: 'aaranya', logo_url: null, description: null, is_featured: true, is_active: true },
  { id: 'brand-2', name: 'Saanjh', slug: 'saanjh', logo_url: null, description: null, is_featured: true, is_active: true },
];

export const demoStores: Store[] = [
  { id: 'store-1', vendor_id: 'vendor-1', name: 'Aaranya Atelier', slug: 'aaranya-atelier', description: 'Contemporary Indian craft.', logo_url: null, banner_url: null, contact_email: null, contact_phone: null, address: null, city: 'Jaipur', state: 'Rajasthan', pin_code: '302001', is_active: true, is_featured: true, rating_avg: 4.8, total_sales: 1240 },
  { id: 'store-2', vendor_id: 'vendor-2', name: 'Saanjh Collective', slug: 'saanjh-collective', description: 'Slow fashion and everyday luxury.', logo_url: null, banner_url: null, contact_email: null, contact_phone: null, address: null, city: 'Mumbai', state: 'Maharashtra', pin_code: '400001', is_active: true, is_featured: true, rating_avg: 4.7, total_sales: 980 },
];

const image = (id: string) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=900&q=85`;

export const demoProducts: Product[] = [
  product('p-1', 'Mulmul Handblock Cotton Dress', 'mulmul-handblock-cotton-dress', 'A breathable handblock dress finished with delicate gathers.', 3490, 2790, 'Women', 'women', 'Aaranya', 'aaranya', 'store-1', 'vendor-1', 'photo-1572804013427-4d7ca7268217', ['S', 'M', 'L'], 'Ivory'),
  product('p-2', 'Midnight Linen Overshirt', 'midnight-linen-overshirt', 'Relaxed linen overshirt for effortless all-season layering.', 4290, null, 'Men', 'men', 'Saanjh', 'saanjh', 'store-2', 'vendor-2', 'photo-1607345366928-199ea26cfe3e', ['S', 'M', 'L', 'XL'], 'Midnight'),
  product('p-3', 'Ivory Embroidered Juttis', 'ivory-embroidered-juttis', 'Hand-embroidered leather flats with cushioned comfort.', 2490, 1990, 'Footwear', 'footwear', 'Aaranya', 'aaranya', 'store-1', 'vendor-1', 'photo-1543163521-1bf539c55dd2', ['36', '37', '38', '39', '40'], 'Ivory'),
  product('p-4', 'Botanical Glow Ritual Set', 'botanical-glow-ritual-set', 'A nourishing botanical skincare set for a luminous routine.', 2890, 2290, 'Beauty', 'beauty', 'Saanjh', 'saanjh', 'store-2', 'vendor-2', 'photo-1596462502278-27bfdc403348', ['One Size'], 'Natural'),
  product('p-5', 'Saffron Textured Cushion', 'saffron-textured-cushion', 'Artisan-woven cushion cover in warm saffron tones.', 1890, null, 'Home', 'home', 'Aaranya', 'aaranya', 'store-1', 'vendor-1', 'photo-1586023492125-27b2c045efd7', ['One Size'], 'Saffron'),
  product('p-6', 'Rosewood Silk Saree', 'rosewood-silk-saree', 'A graceful silk saree with a finely bordered pallu.', 8990, 6990, 'Women', 'women', 'Saanjh', 'saanjh', 'store-2', 'vendor-2', 'photo-1610030469983-98e550d6193c', ['One Size'], 'Rosewood'),
  product('p-7', 'Sandstone Everyday Sandals', 'sandstone-everyday-sandals', 'Minimal leather sandals with a flexible everyday sole.', 2990, null, 'Footwear', 'footwear', 'Saanjh', 'saanjh', 'store-2', 'vendor-2', 'photo-1562273138-f46be4ebdf33', ['36', '37', '38', '39', '40'], 'Sandstone'),
  product('p-8', 'Sage Ceramic Table Vase', 'sage-ceramic-table-vase', 'Hand-finished ceramic vase for branches or dried florals.', 3490, 2790, 'Home', 'home', 'Aaranya', 'aaranya', 'store-1', 'vendor-1', 'photo-1618220179428-22790b461013', ['One Size'], 'Sage'),
];

function product(
  id: string, name: string, slug: string, description: string, price: number, salePrice: number | null,
  categoryName: string, categorySlug: string, brandName: string, brandSlug: string, storeId: string,
  vendorId: string, photoId: string, sizes: string[], color: string
): Product {
  const category = demoCategories.find((c) => c.slug === categorySlug)!;
  const brand = demoBrands.find((b) => b.slug === brandSlug)!;
  const store = demoStores.find((s) => s.id === storeId)!;
  return {
    id, vendor_id: vendorId, store_id: storeId, category_id: category.id, subcategory_id: null, brand_id: brand.id,
    name, slug, description, specifications: { Material: 'Premium artisan-crafted materials', Care: 'Gentle care recommended' },
    price, sale_price: salePrice, sku: `VL-${id.toUpperCase()}`, is_published: true, is_featured: true,
    is_trending: true, is_new_arrival: true, is_bestseller: true, approval_status: 'approved', rejection_reason: null,
    rating_avg: 4.6 + (Number(id.slice(-1)) % 4) / 10, review_count: 18 + Number(id.slice(-1)) * 7,
    sales_count: 120 + Number(id.slice(-1)) * 35, created_at: new Date(2026, 11, 1 - Number(id.slice(-1))).toISOString(),
    categories: category, brands: brand, stores: store,
    product_images: [{ id: `${id}-img`, product_id: id, image_url: image(photoId), alt_text: name, display_order: 1, is_primary: true }],
    product_variants: sizes.map((size, index) => ({
      id: `${id}-variant-${index}`, product_id: id, size, color_name: color, color_hex: '#123C3A',
      sku: `VL-${id}-${index}`, price_override: null, stock_qty: 12 - index, is_active: true,
    })),
  };
}

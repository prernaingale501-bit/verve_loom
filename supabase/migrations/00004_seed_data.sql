-- ============================================================================
-- Migration 00004: Initial Marketplace Settings, Categories, Brands, Coupons,
-- Banners & Fashion Editorial Blogs (Fashion & Lifestyle Only - No Electronics)
-- ============================================================================

-- Default Website Settings
INSERT INTO public.website_settings (
  site_name, contact_email, contact_phone, contact_address,
  default_commission_rate, flat_shipping_fee, free_shipping_threshold, tax_rate
)
SELECT
  'Verve & Loom',
  'concierge@verveandloom.in',
  '+91 22 4890 1200',
  '14 Kala Ghoda Heritage Lane, Fort, Mumbai 400001',
  12.00, 99.00, 1999.00, 12.00
WHERE NOT EXISTS (SELECT 1 FROM public.website_settings);

-- Roles & Permissions matrix
INSERT INTO public.roles_permissions (role, permission_key, description) VALUES
  ('customer', 'catalog:read', 'Browse public fashion catalog'),
  ('customer', 'cart:manage', 'Manage own shopping cart and wishlist'),
  ('customer', 'orders:own', 'Place orders, track shipments, request returns/cancellations'),
  ('vendor', 'store:manage', 'Manage own approved storefront'),
  ('vendor', 'products:manage', 'Create, edit, and publish own products when approved'),
  ('vendor', 'suborders:fulfill', 'Process, pack, ship, and manage own suborders'),
  ('vendor', 'payouts:request', 'Request payouts from settled net earnings'),
  ('admin', 'marketplace:full', 'Full super admin control over vendors, customers, orders, commissions, payouts, and settings')
ON CONFLICT (role, permission_key) DO NOTHING;

-- 10 Required Fashion & Lifestyle Categories (NO Electronics)
INSERT INTO public.categories (name, slug, description, image_url, commission_rate, display_order) VALUES
  ('Women', 'women', 'Contemporary silhouettes, artisanal sarees, and tailored resort wear.', 'https://images.unsplash.com/photo-1483985988635-767283938f10?auto=format&fit=crop&w=800&q=80', 12.00, 1),
  ('Men', 'men', 'Linen tailoring, bandhgala jackets, and refined everyday essentials.', 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=800&q=80', 12.00, 2),
  ('Kids', 'kids', 'Organic cotton ensembles and festive wear crafted for comfort.', 'https://images.unsplash.com/photo-1519238263530-99bdd11df2ea?auto=format&fit=crop&w=800&q=80', 10.00, 3),
  ('Clothing', 'clothing', 'Breathable natural fabrics, handloom weaves, and seasonal separates.', 'https://images.unsplash.com/photo-1558769132-cb1aea458c5e?auto=format&fit=crop&w=800&q=80', 12.00, 4),
  ('Footwear', 'footwear', 'Handcrafted leather loafers, embroidered juttis, and artisanal sandals.', 'https://images.unsplash.com/photo-1543163521-1bf539c55dd2?auto=format&fit=crop&w=800&q=80', 14.00, 5),
  ('Beauty', 'beauty', 'Ayurvedic skincare, botanical serums, and clean colour cosmetics.', 'https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&w=800&q=80', 15.00, 6),
  ('Jewellery', 'jewellery', '22k gold-plated vermeil, polki accents, and sculptural heirloom pieces.', 'https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?auto=format&fit=crop&w=800&q=80', 15.00, 7),
  ('Accessories', 'accessories', 'Full-grain leather totes, silk scarves, and handcrafted belts.', 'https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=800&q=80', 13.00, 8),
  ('Ethnic Wear', 'ethnic-wear', 'Chanderi kurtas, Banarasi drapes, and festive lehenga sets.', 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=800&q=80', 12.00, 9),
  ('Western Wear', 'western-wear', 'Structured blazers, pleated midi dresses, and relaxed denim.', 'https://images.unsplash.com/photo-1539109136881-3be0616acf4b?auto=format&fit=crop&w=800&q=80', 12.00, 10)
ON CONFLICT (slug) DO NOTHING;

-- Subcategories
INSERT INTO public.subcategories (category_id, name, slug, display_order)
SELECT id, 'Dresses & Jumpsuits', 'dresses-jumpsuits', 1 FROM public.categories WHERE slug = 'women'
ON CONFLICT (slug) DO NOTHING;
INSERT INTO public.subcategories (category_id, name, slug, display_order)
SELECT id, 'Sarees & Drapes', 'sarees-drapes', 2 FROM public.categories WHERE slug = 'ethnic-wear'
ON CONFLICT (slug) DO NOTHING;
INSERT INTO public.subcategories (category_id, name, slug, display_order)
SELECT id, 'Kurtas & Sherwanis', 'kurtas-sherwanis', 1 FROM public.categories WHERE slug = 'men'
ON CONFLICT (slug) DO NOTHING;
INSERT INTO public.subcategories (category_id, name, slug, display_order)
SELECT id, 'Tailored Blazers', 'tailored-blazers', 1 FROM public.categories WHERE slug = 'western-wear'
ON CONFLICT (slug) DO NOTHING;
INSERT INTO public.subcategories (category_id, name, slug, display_order)
SELECT id, 'Artisanal Juttis & Loafers', 'juttis-loafers', 1 FROM public.categories WHERE slug = 'footwear'
ON CONFLICT (slug) DO NOTHING;
INSERT INTO public.subcategories (category_id, name, slug, display_order)
SELECT id, 'Botanical Skincare', 'botanical-skincare', 1 FROM public.categories WHERE slug = 'beauty'
ON CONFLICT (slug) DO NOTHING;
INSERT INTO public.subcategories (category_id, name, slug, display_order)
SELECT id, 'Earrings & Necklaces', 'earrings-necklaces', 1 FROM public.categories WHERE slug = 'jewellery'
ON CONFLICT (slug) DO NOTHING;
INSERT INTO public.subcategories (category_id, name, slug, display_order)
SELECT id, 'Leather Totes & Scarves', 'totes-scarves', 1 FROM public.categories WHERE slug = 'accessories'
ON CONFLICT (slug) DO NOTHING;

-- Brands
INSERT INTO public.brands (name, slug, logo_url, description, is_featured) VALUES
  ('Aurelia Loom', 'aurelia-loom', 'https://images.unsplash.com/photo-1558769132-cb1aea458c5e?auto=format&fit=crop&w=300&q=80', 'Handwoven Chanderi and linen silhouettes from Madhya Pradesh artisans.', TRUE),
  ('Kora & Co', 'kora-and-co', 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=300&q=80', 'Minimalist menswear and unstructured resort tailoring.', TRUE),
  ('Zari Heritage', 'zari-heritage', 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=300&q=80', 'Festive ethnic couture crafted with heritage zardozi and silk.', TRUE),
  ('Vana Botanicals', 'vana-botanicals', 'https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&w=300&q=80', 'Cold-pressed Ayurvedic elixirs and clean mineral beauty.', TRUE),
  ('Solace Atelier', 'solace-atelier', 'https://images.unsplash.com/photo-1539109136881-3be0616acf4b?auto=format&fit=crop&w=300&q=80', 'Modern western separates in organic Tencel and raw silk.', TRUE),
  ('Terracotta Steps', 'terracotta-steps', 'https://images.unsplash.com/photo-1543163521-1bf539c55dd2?auto=format&fit=crop&w=300&q=80', 'Hand-lasted leather footwear and embroidered juttis.', TRUE),
  ('Sona Vermeil', 'sona-vermeil', 'https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?auto=format&fit=crop&w=300&q=80', 'Sculptural 22k gold-vermeil jewellery and freshwater pearls.', TRUE),
  ('Loomcraft Kids', 'loomcraft-kids', 'https://images.unsplash.com/photo-1519238263530-99bdd11df2ea?auto=format&fit=crop&w=300&q=80', 'GOTS-certified organic muslin and festive kidswear.', FALSE)
ON CONFLICT (slug) DO NOTHING;

-- Coupons
INSERT INTO public.coupons (code, description, discount_type, discount_value, min_order_value, max_discount, usage_limit, expiry_date, is_active) VALUES
  ('VERVE15', '15% off on orders above ₹2,500', 'percentage', 15.00, 2500.00, 1500.00, 500, NOW() + INTERVAL '180 days', TRUE),
  ('WELCOME500', 'Flat ₹500 off on your first atelier order above ₹3,000', 'fixed', 500.00, 3000.00, 500.00, 1000, NOW() + INTERVAL '365 days', TRUE),
  ('FESTIVE20', '20% festive privilege up to ₹2,000', 'percentage', 20.00, 4999.00, 2000.00, 250, NOW() + INTERVAL '90 days', TRUE)
ON CONFLICT (code) DO NOTHING;

-- Homepage Banners
INSERT INTO public.banners (title, subtitle, cta_text, cta_link, image_url, placement, display_order, is_active) VALUES
  ('The Monsoon Linen & Silk Edit', 'Handwoven silhouettes from independent Indian ateliers, curated for effortless elegance.', 'Explore New Arrivals', '/shop?filter=new', 'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=1600&q=80', 'hero', 1, TRUE),
  ('Heirloom Ethnic & Festive Couture', 'Discover Chanderi drapes, hand-embroidered kurtas, and 22k vermeil accents.', 'Shop Ethnic Wear', '/shop?category=ethnic-wear', 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=1400&q=80', 'hero', 2, TRUE),
  ('Artisanal Footwear & Leather Craft', 'Small-batch loafers, braided mules, and structured totes built to age gracefully.', 'Shop Accessories', '/shop?category=footwear', 'https://images.unsplash.com/photo-1543163521-1bf539c55dd2?auto=format&fit=crop&w=1400&q=80', 'seasonal', 3, TRUE)
ON CONFLICT DO NOTHING;

-- Fashion Blogs
INSERT INTO public.fashion_blogs (title, slug, excerpt, content, cover_image, author_name, category) VALUES
  (
    'Inside the Chanderi Looms: How Handwoven Silk-Cotton Defines Modern Minimalism',
    'inside-chanderi-looms-modern-minimalism',
    'A closer look at how third-generation weavers are pairing heritage motifs with architectural tailoring.',
    'Chanderi weaving has evolved from royal courts into contemporary wardrobes without losing its featherlight translucence. Across our partner ateliers in Madhya Pradesh, artisans spend up to three weeks crafting a single yardage using unbleached silk warp and fine cotton weft. When paired with relaxed, unstructured tailoring, the textile breathes effortlessly in humid coastal climates while retaining an unmistakable lustre.',
    'https://images.unsplash.com/photo-1558769132-cb1aea458c5e?auto=format&fit=crop&w=1000&q=80',
    'Meera Deshmukh',
    'Craft & Heritage'
  ),
  (
    'Building a 10-Piece Capsule Wardrobe for Work and Weekend',
    '10-piece-capsule-wardrobe-work-weekend',
    'From raw-linen blazers to hand-lasted loafers, here is how to curate versatile pieces that outlast trends.',
    'A thoughtful capsule wardrobe starts with tactile neutrals: warm ivory, deep forest teal, and sandstone linen. Anchor your rotation with one unstructured blazer, two breathable poplin or khadi shirts, tailored wide-leg trousers, and a hand-stitched leather tote that transitions seamlessly from studio meetings to evening dinners.',
    'https://images.unsplash.com/photo-1483985988635-767283938f10?auto=format&fit=crop&w=1000&q=80',
    'Aarav Kulkarni',
    'Style Guide'
  ),
  (
    'Ayurvedic Botanicals: Clean Skincare Rituals for Humid Seasons',
    'ayurvedic-botanicals-humid-seasons',
    'Why cold-pressed vetiver, saffron, and rosewater formulations are replacing heavy synthetic creams.',
    'Humid weather demands lightweight hydration that respects the skin barrier. Small-batch apothecaries on Verve & Loom macerate wild-harvested botanicals in copper vessels to preserve active phytonutrients without silicones or synthetic fragrance.',
    'https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&w=1000&q=80',
    'Dr. Kavya Nair',
    'Clean Beauty'
  )
ON CONFLICT (slug) DO NOTHING;

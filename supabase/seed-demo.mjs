import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  console.error('Please set VITE_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in your environment.');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function ensureUser(email, password, fullName, role, phone) {
  const { data: list } = await supabase.auth.admin.listUsers();
  const existing = list?.users?.find((u) => u.email === email);
  if (existing) {
    await supabase.from('profiles').update({ role, full_name: fullName, phone }).eq('id', existing.id);
    return existing;
  }
  const { data, error } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName, role: role === 'admin' ? 'customer' : role, phone },
  });
  if (error) throw error;
  await supabase.from('profiles').update({ role, full_name: fullName, phone }).eq('id', data.user.id);
  return data.user;
}

async function seed() {
  console.log('Seeding Verve & Loom demo users, vendors, stores & fashion products...');

  const adminUser = await ensureUser('admin@verveandloom.in', 'Admin@12345', 'Ananya Deshpande (Super Admin)', 'admin', '+91 98200 11000');
  const vendor1User = await ensureUser('atelier@aurelialoom.in', 'Vendor@12345', 'Rhea Kapoor', 'vendor', '+91 98201 22001');
  const vendor2User = await ensureUser('studio@koraandco.in', 'Vendor@12345', 'Kabir Malhotra', 'vendor', '+91 98202 33002');
  const pendingVendorUser = await ensureUser('pending@zariheritage.in', 'Vendor@12345', 'Siddharth Rao', 'vendor', '+91 98203 44003');
  const customerUser = await ensureUser('customer@verveandloom.in', 'Customer@12345', 'Diya Sharma', 'customer', '+91 98204 55004');

  // Seed Vendors
  const { data: v1 } = await supabase.from('vendors').upsert({
    user_id: vendor1User.id,
    status: 'approved',
    commission_rate: 12,
    approved_at: new Date().toISOString(),
    approved_by: adminUser.id,
  }, { onConflict: 'user_id' }).select().single();

  const { data: v2 } = await supabase.from('vendors').upsert({
    user_id: vendor2User.id,
    status: 'approved',
    commission_rate: 12,
    approved_at: new Date().toISOString(),
    approved_by: adminUser.id,
  }, { onConflict: 'user_id' }).select().single();

  const { data: vPending } = await supabase.from('vendors').upsert({
    user_id: pendingVendorUser.id,
    status: 'pending',
  }, { onConflict: 'user_id' }).select().single();

  // Seed Vendor Applications
  await supabase.from('vendor_applications').insert([
    {
      vendor_id: v1.id, full_name: 'Rhea Kapoor', email: 'atelier@aurelialoom.in', mobile: '+91 98201 22001',
      business_name: 'Aurelia Loom Textiles Pvt Ltd', store_name: 'Aurelia Loom Atelier',
      store_description: 'Handwoven Chanderi, mulberry silk, and artisanal womenswear.',
      business_category: 'Ethnic Wear & Women', business_address: '22 Colaba Causeway', city: 'Mumbai', state: 'Maharashtra', pin_code: '400001',
      gst_number: '27AABCA1234F1Z5', pan_number: 'AABCA1234F',
      bank_account_name: 'Aurelia Loom Textiles Pvt Ltd', bank_account_number: '912020045678123', bank_ifsc: 'HDFC0000060', bank_name: 'HDFC Bank',
    },
    {
      vendor_id: vPending.id, full_name: 'Siddharth Rao', email: 'pending@zariheritage.in', mobile: '+91 98203 44003',
      business_name: 'Zari Heritage Crafts', store_name: 'Zari Heritage',
      store_description: 'Festive zardozi kurtas, sherwanis, and bridal dupattas.',
      business_category: 'Ethnic Wear', business_address: '18 Johari Bazaar', city: 'Jaipur', state: 'Rajasthan', pin_code: '302003',
      gst_number: '08AABCZ9876K1Z2', pan_number: 'AABCZ9876K',
      bank_account_name: 'Zari Heritage Crafts', bank_account_number: '50200011223344', bank_ifsc: 'ICIC0000012', bank_name: 'ICICI Bank',
    },
  ]);

  // Seed Stores
  const { data: s1 } = await supabase.from('stores').upsert({
    vendor_id: v1.id, name: 'Aurelia Loom Atelier', slug: 'aurelia-loom-atelier',
    description: 'Handwoven Chanderi, linen dresses, and heirloom silk drapes crafted in small batches.',
    logo_url: 'https://images.unsplash.com/photo-1558769132-cb1aea458c5e?auto=format&fit=crop&w=300&q=80',
    banner_url: 'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=1200&q=80',
    contact_email: 'atelier@aurelialoom.in', contact_phone: '+91 98201 22001',
    city: 'Mumbai', state: 'Maharashtra', pin_code: '400001', is_active: true, is_featured: true, rating_avg: 4.8,
  }, { onConflict: 'vendor_id' }).select().single();

  const { data: s2 } = await supabase.from('stores').upsert({
    vendor_id: v2.id, name: 'Kora & Co Studio', slug: 'kora-and-co-studio',
    description: 'Modern menswear tailoring, handcrafted leather footwear, and clean botanicals.',
    logo_url: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=300&q=80',
    banner_url: 'https://images.unsplash.com/photo-1441984904996-e0b6ba687e04?auto=format&fit=crop&w=1200&q=80',
    contact_email: 'studio@koraandco.in', contact_phone: '+91 98202 33002',
    city: 'Bengaluru', state: 'Karnataka', pin_code: '560001', is_active: true, is_featured: true, rating_avg: 4.7,
  }, { onConflict: 'vendor_id' }).select().single();

  // Fetch categories and brands
  const { data: categories } = await supabase.from('categories').select('*');
  const { data: brands } = await supabase.from('brands').select('*');
  const catBySlug = Object.fromEntries((categories ?? []).map((c) => [c.slug, c.id]));
  const brandBySlug = Object.fromEntries((brands ?? []).map((b) => [b.slug, b.id]));

  const catalog = [
    {
      vendor_id: v1.id, store_id: s1.id, category_id: catBySlug['women'], brand_id: brandBySlug['aurelia-loom'],
      name: 'Chanderi Silk Pleated Midi Dress', slug: 'chanderi-silk-pleated-midi-dress',
      description: 'Featherlight handwoven Chanderi silk-cotton dress with knife pleats, mother-of-pearl buttons, and breathable mulmul lining.',
      specifications: { Fabric: '70% Chanderi Silk, 30% Cotton', Fit: 'Relaxed A-Line', Care: 'Dry Clean Only', Origin: 'Madhya Pradesh, India' },
      price: 6800, sale_price: 5490, sku: 'VL-WMN-001', is_featured: true, is_trending: true, is_bestseller: true,
      img: 'https://images.unsplash.com/photo-1595777457583-95e059d581b8?auto=format&fit=crop&w=900&q=80',
      sizes: ['XS', 'S', 'M', 'L', 'XL'], color: ['Forest Teal', '#123C3A'],
    },
    {
      vendor_id: v1.id, store_id: s1.id, category_id: catBySlug['ethnic-wear'], brand_id: brandBySlug['zari-heritage'],
      name: 'Ivory Zari Handloom Kurta Set', slug: 'ivory-zari-handloom-kurta-set',
      description: 'Three-piece festive kurta set woven with delicate antique gold zari borders and paired with an organza dupatta.',
      specifications: { Fabric: 'Handloom Silk Blend', Pieces: 'Kurta, Trousers & Dupatta', Care: 'Dry Clean Only' },
      price: 8900, sale_price: 7450, sku: 'VL-ETH-002', is_featured: true, is_trending: true, is_bestseller: true,
      img: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=900&q=80',
      sizes: ['S', 'M', 'L', 'XL'], color: ['Warm Ivory', '#F7F4ED'],
    },
    {
      vendor_id: v2.id, store_id: s2.id, category_id: catBySlug['men'], brand_id: brandBySlug['kora-and-co'],
      name: 'Unstructured European Linen Blazer', slug: 'unstructured-european-linen-blazer',
      description: 'Tailored single-breasted blazer in breathable European flax linen with horn buttons and half-canvas construction.',
      specifications: { Fabric: '100% European Flax Linen', Lining: 'Bemberg Cupro Half-Lined', Fit: 'Tailored Modern' },
      price: 9500, sale_price: 7990, sku: 'VL-MEN-003', is_featured: true, is_trending: true, is_bestseller: true,
      img: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=900&q=80',
      sizes: ['38', '40', '42', '44'], color: ['Sandstone', '#D5A56D'],
    },
    {
      vendor_id: v2.id, store_id: s2.id, category_id: catBySlug['footwear'], brand_id: brandBySlug['terracotta-steps'],
      name: 'Hand-Lasted Suede Penny Loafers', slug: 'hand-lasted-suede-penny-loafers',
      description: 'Blake-stitched suede loafers crafted by third-generation shoemakers with cushioned calfskin insoles.',
      specifications: { Upper: 'Italian Goat Suede', Sole: 'Vegetable-Tanned Leather', Construction: 'Blake Stitch' },
      price: 6200, sale_price: 4950, sku: 'VL-FTW-004', is_featured: true, is_trending: false, is_bestseller: true,
      img: 'https://images.unsplash.com/photo-1543163521-1bf539c55dd2?auto=format&fit=crop&w=900&q=80',
      sizes: ['UK 7', 'UK 8', 'UK 9', 'UK 10'], color: ['Espresso', '#4A3525'],
    },
    {
      vendor_id: v1.id, store_id: s1.id, category_id: catBySlug['jewellery'], brand_id: brandBySlug['sona-vermeil'],
      name: '22k Gold Vermeil Pearl Drop Earrings', slug: '22k-gold-vermeil-pearl-drop-earrings',
      description: 'Sculptural hammered hoops in 22k gold vermeil over sterling silver, finished with baroque freshwater pearls.',
      specifications: { Base: '925 Sterling Silver', Plating: '2.5 Micron 22k Gold Vermeil', Stone: 'Freshwater Pearl' },
      price: 3800, sale_price: 3250, sku: 'VL-JWL-005', is_featured: true, is_trending: true, is_bestseller: false,
      img: 'https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?auto=format&fit=crop&w=900&q=80',
      sizes: ['One Size'], color: ['Champagne Gold', '#D5A56D'],
    },
    {
      vendor_id: v2.id, store_id: s2.id, category_id: catBySlug['beauty'], brand_id: brandBySlug['vana-botanicals'],
      name: 'Kumkumadi & Saffron Radiance Elixir', slug: 'kumkumadi-saffron-radiance-elixir',
      description: 'Cold-pressed Kashmiri saffron, vetiver root, and sweet almond oil facial serum for luminous hydration.',
      specifications: { Volume: '30 ml', Key_Actives: 'Kashmiri Saffron, Vetiver, Lotus', Certification: 'Cruelty-Free & Paraben-Free' },
      price: 2450, sale_price: 2100, sku: 'VL-BTY-006', is_featured: false, is_trending: true, is_bestseller: true,
      img: 'https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&w=900&q=80',
      sizes: ['30 ml'], color: ['Amber', '#D5A56D'],
    },
    {
      vendor_id: v1.id, store_id: s1.id, category_id: catBySlug['accessories'], brand_id: brandBySlug['solace-atelier'],
      name: 'Full-Grain Artisanal Market Tote', slug: 'full-grain-artisanal-market-tote',
      description: 'Supple vegetable-tanned leather tote with hand-braided shoulder straps and an internal linen zip pouch.',
      specifications: { Material: 'Full-Grain Vegetable Tanned Leather', Dimensions: '38cm x 32cm x 14cm', Hardware: 'Brushed Brass' },
      price: 7400, sale_price: null, sku: 'VL-ACC-007', is_featured: true, is_trending: false, is_bestseller: true,
      img: 'https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=900&q=80',
      sizes: ['One Size'], color: ['Cognac', '#9E5B40'],
    },
    {
      vendor_id: v1.id, store_id: s1.id, category_id: catBySlug['western-wear'], brand_id: brandBySlug['solace-atelier'],
      name: 'Organic Tencel Wrap Trench Coat', slug: 'organic-tencel-wrap-trench-coat',
      description: 'Fluid double-draped trench coat in sustainably sourced Tencel twill with storm flaps and tie belt.',
      specifications: { Fabric: '100% Tencel Lyocell', Fit: 'Relaxed Tailored', Care: 'Gentle Cold Wash' },
      price: 8200, sale_price: 6890, sku: 'VL-WST-008', is_featured: true, is_trending: true, is_bestseller: false,
      img: 'https://images.unsplash.com/photo-1539109136881-3be0616acf4b?auto=format&fit=crop&w=900&q=80',
      sizes: ['XS', 'S', 'M', 'L'], color: ['Sage Olive', '#758B83'],
    },
    {
      vendor_id: v1.id, store_id: s1.id, category_id: catBySlug['kids'], brand_id: brandBySlug['loomcraft-kids'],
      name: 'Organic Muslin Block-Print Kurta Set', slug: 'organic-muslin-block-print-kurta-set',
      description: 'Soft hand-block printed organic cotton muslin kurta and dhoti pant set gentle on delicate skin.',
      specifications: { Fabric: '100% GOTS Organic Cotton', Dye: 'Natural Azo-Free Dyes', Age_Group: '2-8 Years' },
      price: 2200, sale_price: 1850, sku: 'VL-KID-009', is_featured: false, is_trending: false, is_bestseller: true,
      img: 'https://images.unsplash.com/photo-1519238263530-99bdd11df2ea?auto=format&fit=crop&w=900&q=80',
      sizes: ['2-3Y', '4-5Y', '6-7Y'], color: ['Terracotta', '#B95D50'],
    },
    {
      vendor_id: v2.id, store_id: s2.id, category_id: catBySlug['clothing'], brand_id: brandBySlug['kora-and-co'],
      name: 'Handspun Khadi Relaxed Camp Shirt', slug: 'handspun-khadi-relaxed-camp-shirt',
      description: 'Breathable handspun khadi cotton camp-collar shirt with coconut shell buttons and French seams.',
      specifications: { Fabric: '100% Handspun Khadi Cotton', Collar: 'Camp Collar', Care: 'Machine Wash Cold' },
      price: 3400, sale_price: 2890, sku: 'VL-CLG-010', is_featured: false, is_trending: true, is_bestseller: false,
      img: 'https://images.unsplash.com/photo-1558769132-cb1aea458c5e?auto=format&fit=crop&w=900&q=80',
      sizes: ['S', 'M', 'L', 'XL'], color: ['Deep Teal', '#123C3A'],
    },
  ];

  for (const item of catalog) {
    const { data: prod } = await supabase.from('products').upsert({
      vendor_id: item.vendor_id,
      store_id: item.store_id,
      category_id: item.category_id,
      brand_id: item.brand_id,
      name: item.name,
      slug: item.slug,
      description: item.description,
      specifications: item.specifications,
      price: item.price,
      sale_price: item.sale_price,
      sku: item.sku,
      is_published: true,
      is_featured: item.is_featured,
      is_trending: item.is_trending,
      is_new_arrival: true,
      is_bestseller: item.is_bestseller,
      approval_status: 'approved',
      rating_avg: 4.7,
      review_count: 12,
    }, { onConflict: 'slug' }).select().single();

    if (prod) {
      await supabase.from('product_images').delete().eq('product_id', prod.id);
      await supabase.from('product_images').insert([
        { product_id: prod.id, image_url: item.img, alt_text: item.name, display_order: 0, is_primary: true },
        { product_id: prod.id, image_url: item.img, alt_text: `${item.name} detail`, display_order: 1, is_primary: false },
      ]);
      for (const sz of item.sizes) {
        await supabase.from('product_variants').upsert({
          product_id: prod.id,
          size: sz,
          color_name: item.color[0],
          color_hex: item.color[1],
          sku: `${item.sku}-${sz.replace(/\s+/g, '')}`,
          stock_qty: 18,
          is_active: true,
        }, { onConflict: 'product_id,size,color_name' });
      }
    }
  }

  // Seed default customer address
  await supabase.from('addresses').upsert({
    user_id: customerUser.id,
    label: 'Home',
    full_name: 'Diya Sharma',
    phone: '+91 98204 55004',
    line1: '402 Sea Breeze Residency, Pali Hill',
    line2: 'Bandra West',
    city: 'Mumbai',
    state: 'Maharashtra',
    pin_code: '400050',
    country: 'India',
    is_default: true,
  });

  console.log('Seed complete! Demo accounts:');
  console.log('  Admin:    admin@verveandloom.in / Admin@12345');
  console.log('  Vendor 1: atelier@aurelialoom.in / Vendor@12345 (Approved)');
  console.log('  Vendor 2: studio@koraandco.in / Vendor@12345 (Approved)');
  console.log('  Vendor 3: pending@zariheritage.in / Vendor@12345 (Pending)');
  console.log('  Customer: customer@verveandloom.in / Customer@12345');
}

seed().catch((e) => {
  console.error(e);
  process.exit(1);
});

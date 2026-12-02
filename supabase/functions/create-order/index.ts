import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import { corsHeaders } from '../_shared/cors.ts';
import { getAuthenticatedUser, getSupabaseAdmin } from '../_shared/supabaseAdmin.ts';

interface CartPayloadItem {
  product_id: string;
  variant_id?: string | null;
  quantity: number;
  selected_size: string;
  selected_color: string;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { user, error: authErr } = await getAuthenticatedUser(req);
    if (!user) {
      return new Response(JSON.stringify({ error: authErr }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const body = await req.json();
    const {
      items,
      address_snapshot,
      coupon_code,
      delivery_option = 'standard',
      payment_method = 'cod',
      notes = '',
    }: {
      items: CartPayloadItem[];
      address_snapshot: Record<string, unknown>;
      coupon_code?: string | null;
      delivery_option?: 'standard' | 'express';
      payment_method: 'cod' | 'razorpay';
      notes?: string;
    } = body;

    if (!items || !Array.isArray(items) || items.length === 0) {
      return new Response(JSON.stringify({ error: 'Cart is empty' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const admin = getSupabaseAdmin();

    // 1. Fetch website settings for shipping, tax, and default commission
    const { data: settings } = await admin
      .from('website_settings')
      .select('*')
      .limit(1)
      .single();

    const defaultCommission = Number(settings?.default_commission_rate ?? 12);
    const flatShipping = Number(settings?.flat_shipping_fee ?? 99);
    const freeThreshold = Number(settings?.free_shipping_threshold ?? 1999);
    const taxRate = Number(settings?.tax_rate ?? 12);

    // 2. Validate every product, vendor approval, variant & stock server-side
    const productIds = [...new Set(items.map((i) => i.product_id))];
    const { data: products, error: prodErr } = await admin
      .from('products')
      .select(`
        id, name, price, sale_price, vendor_id, store_id, category_id, is_published, approval_status,
        vendors!inner(id, status, commission_rate, user_id),
        categories(id, commission_rate),
        product_images(image_url, is_primary),
        product_variants(id, size, color_name, price_override, stock_qty, is_active)
      `)
      .in('id', productIds);

    if (prodErr || !products) {
      throw new Error(prodErr?.message ?? 'Failed to fetch products');
    }

    const productMap = new Map(products.map((p: any) => [p.id, p]));
    let subtotal = 0;

    // Group items by vendor_id for multi-vendor order splitting
    const vendorBuckets = new Map<
      string,
      {
        vendor_id: string;
        store_id: string;
        vendor_user_id: string;
        subtotal: number;
        items: Array<{
          product_id: string;
          variant_id: string | null;
          vendor_id: string;
          product_name: string;
          product_image: string | null;
          size: string;
          color: string;
          unit_price: number;
          quantity: number;
          line_total: number;
          commission_rate: number;
        }>;
      }
    >();

    for (const item of items) {
      const prod: any = productMap.get(item.product_id);
      if (!prod) throw new Error(`Product ${item.product_id} not found`);
      if (!prod.is_published || prod.approval_status !== 'approved') {
        throw new Error(`Product "${prod.name}" is no longer available`);
      }
      if (prod.vendors.status !== 'approved') {
        throw new Error(`Vendor for "${prod.name}" is currently unavailable`);
      }

      const variant = (prod.product_variants || []).find(
        (v: any) =>
          (item.variant_id && v.id === item.variant_id) ||
          (v.size === item.selected_size && v.color_name === item.selected_color)
      );

      if (variant) {
        if (!variant.is_active || variant.stock_qty < item.quantity) {
          throw new Error(`Insufficient stock for "${prod.name}" (${item.selected_size} / ${item.selected_color})`);
        }
      }

      const unitPrice = Number(variant?.price_override ?? prod.sale_price ?? prod.price);
      const lineTotal = Number((unitPrice * item.quantity).toFixed(2));
      subtotal += lineTotal;

      const effectiveCommissionRate = Number(
        prod.vendors.commission_rate ?? prod.categories?.commission_rate ?? defaultCommission
      );

      const primaryImg =
        prod.product_images?.find((img: any) => img.is_primary)?.image_url ??
        prod.product_images?.[0]?.image_url ??
        null;

      const bucket = vendorBuckets.get(prod.vendor_id) ?? {
        vendor_id: prod.vendor_id,
        store_id: prod.store_id,
        vendor_user_id: prod.vendors.user_id,
        subtotal: 0,
        items: [],
      };
      bucket.subtotal += lineTotal;
      bucket.items.push({
        product_id: prod.id,
        variant_id: variant?.id ?? null,
        vendor_id: prod.vendor_id,
        product_name: prod.name,
        product_image: primaryImg,
        size: item.selected_size,
        color: item.selected_color,
        unit_price: unitPrice,
        quantity: item.quantity,
        line_total: lineTotal,
        commission_rate: effectiveCommissionRate,
      });
      vendorBuckets.set(prod.vendor_id, bucket);
    }

    // 3. Validate coupon server-side
    let discountAmount = 0;
    let appliedCoupon: any = null;
    if (coupon_code && coupon_code.trim()) {
      const code = coupon_code.trim().toUpperCase();
      const { data: coupon } = await admin
        .from('coupons')
        .select('*')
        .eq('code', code)
        .eq('is_active', true)
        .single();

      if (!coupon) throw new Error(`Invalid or inactive coupon code "${code}"`);
      const now = new Date();
      if (new Date(coupon.start_date) > now || new Date(coupon.expiry_date) < now) {
        throw new Error(`Coupon "${code}" has expired`);
      }
      if (coupon.usage_limit && coupon.used_count >= coupon.usage_limit) {
        throw new Error(`Coupon "${code}" usage limit reached`);
      }
      if (subtotal < Number(coupon.min_order_value)) {
        throw new Error(`Minimum order value of ₹${coupon.min_order_value} required for "${code}"`);
      }

      if (coupon.discount_type === 'percentage') {
        discountAmount = (subtotal * Number(coupon.discount_value)) / 100;
        if (coupon.max_discount) {
          discountAmount = Math.min(discountAmount, Number(coupon.max_discount));
        }
      } else {
        discountAmount = Math.min(Number(coupon.discount_value), subtotal);
      }
      discountAmount = Number(discountAmount.toFixed(2));
      appliedCoupon = coupon;
    }

    const discountedSubtotal = Math.max(0, subtotal - discountAmount);
    const shippingAmount =
      delivery_option === 'express'
        ? 199
        : discountedSubtotal >= freeThreshold
          ? 0
          : flatShipping;
    const taxAmount = Number(((discountedSubtotal * taxRate) / 100).toFixed(2));
    const totalAmount = Number((discountedSubtotal + shippingAmount + taxAmount).toFixed(2));

    const suffix = Math.random().toString(36).substring(2, 7).toUpperCase();
    const orderNumber = `VL-${new Date().getFullYear()}-${suffix}`;
    const invoiceNumber = `INV-${new Date().getFullYear()}-${suffix}`;

    // 4. Create Parent Order
    const initialOrderStatus = payment_method === 'cod' ? 'confirmed' : 'pending';
    const { data: parentOrder, error: orderErr } = await admin
      .from('orders')
      .insert({
        order_number: orderNumber,
        customer_id: user.id,
        address_snapshot,
        subtotal: Number(subtotal.toFixed(2)),
        discount_amount: discountAmount,
        shipping_amount: shippingAmount,
        tax_amount: taxAmount,
        total_amount: totalAmount,
        coupon_code: appliedCoupon?.code ?? null,
        delivery_option,
        payment_method,
        payment_status: 'pending',
        order_status: initialOrderStatus,
        invoice_number: invoiceNumber,
        notes,
      })
      .select()
      .single();

    if (orderErr || !parentOrder) throw new Error(orderErr?.message ?? 'Order creation failed');

    // 5. Split into Vendor-Specific Suborders, Order Items & Commissions
    const vendorCount = vendorBuckets.size;
    let idx = 1;
    for (const bucket of vendorBuckets.values()) {
      const shareRatio = subtotal > 0 ? bucket.subtotal / subtotal : 1 / vendorCount;
      const subDiscount = Number((discountAmount * shareRatio).toFixed(2));
      const subShipping = Number((shippingAmount * shareRatio).toFixed(2));
      const subTax = Number((taxAmount * shareRatio).toFixed(2));
      const subTotalAmount = Number(
        (bucket.subtotal - subDiscount + subShipping + subTax).toFixed(2)
      );

      // Weighted average commission rate across items in this vendor bucket
      const weightedComm = bucket.items.reduce(
        (acc, it) => acc + (it.line_total * it.commission_rate) / 100,
        0
      );
      const effectiveRate =
        bucket.subtotal > 0 ? Number(((weightedComm / bucket.subtotal) * 100).toFixed(2)) : defaultCommission;
      const commissionAmount = Number(((bucket.subtotal - subDiscount) * (effectiveRate / 100)).toFixed(2));
      const netEarnings = Number((bucket.subtotal - subDiscount - commissionAmount).toFixed(2));

      const suborderNumber = `${orderNumber}-V${idx++}`;
      const { data: suborder, error: subErr } = await admin
        .from('suborders')
        .insert({
          parent_order_id: parentOrder.id,
          suborder_number: suborderNumber,
          vendor_id: bucket.vendor_id,
          store_id: bucket.store_id,
          subtotal: Number(bucket.subtotal.toFixed(2)),
          discount_amount: subDiscount,
          shipping_amount: subShipping,
          tax_amount: subTax,
          total_amount: subTotalAmount,
          commission_rate: effectiveRate,
          commission_amount: commissionAmount,
          net_earnings: netEarnings,
          status: initialOrderStatus,
          estimated_delivery: new Date(Date.now() + (delivery_option === 'express' ? 2 : 5) * 86400000)
            .toISOString()
            .split('T')[0],
        })
        .select()
        .single();

      if (subErr || !suborder) throw new Error(subErr?.message ?? 'Suborder creation failed');

      // Insert order items
      const orderItemsPayload = bucket.items.map((it) => ({
        order_id: parentOrder.id,
        suborder_id: suborder.id,
        product_id: it.product_id,
        variant_id: it.variant_id,
        vendor_id: it.vendor_id,
        product_name: it.product_name,
        product_image: it.product_image,
        size: it.size,
        color: it.color,
        unit_price: it.unit_price,
        quantity: it.quantity,
        line_total: it.line_total,
      }));
      await admin.from('order_items').insert(orderItemsPayload);

      // Record commission ledger entry
      await admin.from('commissions').insert({
        suborder_id: suborder.id,
        vendor_id: bucket.vendor_id,
        order_amount: Number((bucket.subtotal - subDiscount).toFixed(2)),
        commission_rate: effectiveRate,
        commission_amount: commissionAmount,
        net_vendor_amount: netEarnings,
        status: 'earned',
      });

      // For COD, decrement stock immediately & notify vendor
      if (payment_method === 'cod') {
        for (const it of bucket.items) {
          if (it.variant_id) {
            const { data: vRow } = await admin
              .from('product_variants')
              .select('stock_qty')
              .eq('id', it.variant_id)
              .single();
            if (vRow) {
              await admin
                .from('product_variants')
                .update({ stock_qty: Math.max(0, vRow.stock_qty - it.quantity) })
                .eq('id', it.variant_id);
              await admin.from('inventory_logs').insert({
                variant_id: it.variant_id,
                product_id: it.product_id,
                vendor_id: it.vendor_id,
                change_qty: -it.quantity,
                reason: `Order ${suborderNumber}`,
              });
            }
          }
        }
        await admin.from('notifications').insert({
          user_id: bucket.vendor_user_id,
          target_role: 'vendor',
          title: 'New COD Order Received',
          message: `Suborder ${suborderNumber} for ₹${subTotalAmount} is ready for processing.`,
          type: 'order',
          link: '/vendor/orders',
        });
      }
    }

    // 6. Payment record & coupon increment
    await admin.from('payments').insert({
      order_id: parentOrder.id,
      customer_id: user.id,
      payment_method,
      amount: totalAmount,
      currency: 'INR',
      status: 'pending',
    });

    if (appliedCoupon) {
      await admin
        .from('coupons')
        .update({ used_count: (appliedCoupon.used_count ?? 0) + 1 })
        .eq('id', appliedCoupon.id);
    }

    if (payment_method === 'cod') {
      // Clear user cart & notify customer + admin
      const { data: cartRow } = await admin
        .from('carts')
        .select('id')
        .eq('user_id', user.id)
        .maybeSingle();
      if (cartRow) {
        await admin.from('cart_items').delete().eq('cart_id', cartRow.id);
        await admin.from('carts').update({ coupon_code: null }).eq('id', cartRow.id);
      }
      await admin.from('notifications').insert([
        {
          user_id: user.id,
          target_role: 'customer',
          title: 'Order Confirmed',
          message: `Your order ${orderNumber} (₹${totalAmount}) has been confirmed via Cash on Delivery.`,
          type: 'order',
          link: `/dashboard/orders/${parentOrder.id}`,
        },
        {
          target_role: 'admin',
          title: 'New Marketplace Order',
          message: `Order ${orderNumber} worth ₹${totalAmount} placed (COD).`,
          type: 'order',
          link: '/admin/orders',
        },
      ]);
    }

    return new Response(
      JSON.stringify({
        order: parentOrder,
        suborder_count: vendorCount,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err.message ?? 'Order error' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

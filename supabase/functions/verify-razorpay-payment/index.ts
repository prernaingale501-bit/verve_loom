import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import { corsHeaders } from '../_shared/cors.ts';
import { getAuthenticatedUser, getSupabaseAdmin } from '../_shared/supabaseAdmin.ts';

async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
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

    const { order_id, razorpay_order_id, razorpay_payment_id, razorpay_signature } =
      await req.json();

    const keySecret = Deno.env.get('RAZORPAY_KEY_SECRET');
    if (!keySecret) throw new Error('Razorpay secret not configured');

    const expectedSig = await hmacSha256Hex(
      keySecret,
      `${razorpay_order_id}|${razorpay_payment_id}`
    );

    const admin = getSupabaseAdmin();

    if (expectedSig !== razorpay_signature) {
      await admin
        .from('payments')
        .update({ status: 'failed', metadata: { reason: 'Signature mismatch' } })
        .eq('order_id', order_id);

      await admin.from('notifications').insert({
        target_role: 'admin',
        title: 'Payment Verification Failed',
        message: `Razorpay signature mismatch for order ${order_id}`,
        type: 'payment_failure',
        link: '/admin/orders',
      });

      return new Response(JSON.stringify({ error: 'Invalid payment signature' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Mark payment paid and confirm order & suborders
    await admin
      .from('payments')
      .update({
        razorpay_order_id,
        razorpay_payment_id,
        razorpay_signature,
        status: 'paid',
      })
      .eq('order_id', order_id);

    const { data: order } = await admin
      .from('orders')
      .update({ payment_status: 'paid', order_status: 'confirmed' })
      .eq('id', order_id)
      .eq('customer_id', user.id)
      .select()
      .single();

    await admin
      .from('suborders')
      .update({ status: 'confirmed' })
      .eq('parent_order_id', order_id);

    // Decrement stock for order items
    const { data: orderItems } = await admin
      .from('order_items')
      .select('*')
      .eq('order_id', order_id);

    for (const it of orderItems ?? []) {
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
            reason: `Razorpay Payment ${razorpay_payment_id}`,
          });
        }
      }
    }

    // Clear customer cart
    const { data: cartRow } = await admin
      .from('carts')
      .select('id')
      .eq('user_id', user.id)
      .maybeSingle();
    if (cartRow) {
      await admin.from('cart_items').delete().eq('cart_id', cartRow.id);
      await admin.from('carts').update({ coupon_code: null }).eq('id', cartRow.id);
    }

    // Notify customer & admin
    await admin.from('notifications').insert([
      {
        user_id: user.id,
        target_role: 'customer',
        title: 'Payment Successful & Order Confirmed',
        message: `Order ${order?.order_number} (₹${order?.total_amount}) paid via Razorpay.`,
        type: 'order',
        link: `/dashboard/orders/${order_id}`,
      },
      {
        target_role: 'admin',
        title: 'New Paid Order',
        message: `Order ${order?.order_number} worth ₹${order?.total_amount} paid via Razorpay.`,
        type: 'order',
        link: '/admin/orders',
      },
    ]);

    return new Response(JSON.stringify({ verified: true, order }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err.message ?? 'Verification error' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

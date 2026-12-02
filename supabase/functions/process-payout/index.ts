import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import { corsHeaders } from '../_shared/cors.ts';
import { getAuthenticatedUser, getSupabaseAdmin } from '../_shared/supabaseAdmin.ts';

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

    const admin = getSupabaseAdmin();
    const { data: callerProfile } = await admin
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    if (callerProfile?.role !== 'admin') {
      return new Response(JSON.stringify({ error: 'Forbidden: Super Admin access required' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { payout_id, action, payment_reference, admin_notes } = await req.json();
    if (!payout_id || !action) throw new Error('payout_id and action are required');

    if (action === 'mark_paid' && (!payment_reference || !payment_reference.trim())) {
      throw new Error('Authorized payment reference (UTR/Transaction ID) is required before marking payout as paid');
    }

    const statusMap: Record<string, string> = {
      approve: 'approved',
      reject: 'rejected',
      mark_paid: 'paid',
    };
    const nextStatus = statusMap[action];
    if (!nextStatus) throw new Error('Invalid payout action');

    const { data: payout, error: pErr } = await admin
      .from('payouts')
      .update({
        status: nextStatus,
        payment_reference: payment_reference?.trim() ?? null,
        admin_notes: admin_notes ?? null,
        processed_at: new Date().toISOString(),
        processed_by: user.id,
      })
      .eq('id', payout_id)
      .select('*, vendors(user_id)')
      .single();

    if (pErr || !payout) throw new Error(pErr?.message ?? 'Payout update failed');

    if (nextStatus === 'paid') {
      await admin
        .from('commissions')
        .update({ status: 'settled' })
        .eq('vendor_id', payout.vendor_id)
        .eq('status', 'earned');
    }

    await admin.from('notifications').insert({
      user_id: payout.vendors.user_id,
      target_role: 'vendor',
      title: `Payout ${nextStatus.toUpperCase()}`,
      message:
        nextStatus === 'paid'
          ? `Your payout of ₹${payout.amount} has been settled. Ref: ${payment_reference}`
          : `Your payout request of ₹${payout.amount} is now ${nextStatus}.`,
      type: 'payout',
      link: '/vendor/earnings',
    });

    await admin.from('audit_logs').insert({
      actor_id: user.id,
      actor_role: 'admin',
      action: `payout_${action}`,
      entity_type: 'payout',
      entity_id: payout_id,
      details: { nextStatus, payment_reference, admin_notes },
    });

    return new Response(JSON.stringify({ payout }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err.message ?? 'Payout error' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

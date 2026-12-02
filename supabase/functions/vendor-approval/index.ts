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

    const { vendor_id, action, reason, commission_rate } = await req.json();
    if (!vendor_id || !action) throw new Error('vendor_id and action are required');

    const statusMap: Record<string, string> = {
      approve: 'approved',
      reject: 'rejected',
      request_info: 'info_requested',
      suspend: 'suspended',
      reactivate: 'approved',
    };

    const nextStatus = statusMap[action];
    if (!nextStatus) throw new Error(`Unsupported action: ${action}`);
    if (action === 'reject' && (!reason || !reason.trim())) {
      throw new Error('A rejection reason is mandatory');
    }

    const { data: vendor, error: vErr } = await admin
      .from('vendors')
      .update({
        status: nextStatus,
        rejection_reason: action === 'reject' ? reason.trim() : null,
        admin_notes: reason ?? null,
        commission_rate: commission_rate !== undefined ? commission_rate : undefined,
        approved_at: nextStatus === 'approved' ? new Date().toISOString() : undefined,
        approved_by: nextStatus === 'approved' ? user.id : undefined,
      })
      .eq('id', vendor_id)
      .select()
      .single();

    if (vErr || !vendor) throw new Error(vErr?.message ?? 'Vendor update failed');

    // Update store active flag
    await admin
      .from('stores')
      .update({ is_active: nextStatus === 'approved' })
      .eq('vendor_id', vendor_id);

    // Update application review metadata
    await admin
      .from('vendor_applications')
      .update({
        reviewed_at: new Date().toISOString(),
        reviewed_by: user.id,
        review_notes: reason ?? null,
      })
      .eq('vendor_id', vendor_id);

    // Notify vendor
    const messageMap: Record<string, string> = {
      approved: 'Congratulations! Your Verve & Loom vendor application is approved. Your dashboard is now active.',
      rejected: `Your vendor application was not approved. Reason: ${reason}`,
      info_requested: `Additional information requested for your vendor application: ${reason ?? 'Please review your documents.'}`,
      suspended: `Your vendor store has been suspended. Reason: ${reason ?? 'Policy review.'}`,
    };

    await admin.from('notifications').insert({
      user_id: vendor.user_id,
      target_role: 'vendor',
      title: `Vendor Status Updated: ${nextStatus.replace('_', ' ').toUpperCase()}`,
      message: messageMap[nextStatus] ?? 'Your vendor status was updated.',
      type: 'vendor_status',
      link: '/vendor',
    });

    await admin.from('audit_logs').insert({
      actor_id: user.id,
      actor_role: 'admin',
      action: `vendor_${action}`,
      entity_type: 'vendor',
      entity_id: vendor_id,
      details: { nextStatus, reason, commission_rate },
    });

    return new Response(JSON.stringify({ vendor }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err.message ?? 'Vendor approval error' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

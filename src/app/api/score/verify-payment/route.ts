import { NextRequest, NextResponse } from 'next/server';
import { getCashfreeOrder } from '@/lib/b2c/cashfree';
import { getScoreViewer } from '@/lib/score/session';
import { createAdminClient } from '@/lib/supabase/admin';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  const viewerId = getScoreViewer(request);
  const body = await request.json().catch(() => null);
  const requestId = String(body?.request_id || '');
  const orderId = String(body?.order_id || '');
  if (!viewerId || !/^[0-9a-f-]{36}$/i.test(requestId) || !/^CTS_[A-Z0-9]{20}$/.test(orderId)) {
    return NextResponse.json({ error: 'Report session expired.' }, { status: 401 });
  }
  try {
    const supabase = createAdminClient();
    const { data: report } = await supabase.from('score_report_requests')
      .select('id,status').eq('id', requestId).eq('viewer_id', viewerId).maybeSingle();
    if (!report) return NextResponse.json({ error: 'Report request not found.' }, { status: 404 });
    const { data: payment } = await supabase.from('score_payments')
      .select('id,amount_inr,currency,status').eq('request_id', requestId).eq('order_id', orderId).maybeSingle();
    if (!payment) return NextResponse.json({ error: 'Payment order not found.' }, { status: 404 });
    const gateway = await getCashfreeOrder(orderId, 'score');
    if (Number(gateway.order_amount) !== Number(payment.amount_inr) || gateway.order_currency !== payment.currency
      || (gateway.customer_details?.customer_id && gateway.customer_details.customer_id !== requestId)) {
      console.error('[score/verify-payment] gateway order mismatch', { requestId, orderId });
      return NextResponse.json({ error: 'Payment details could not be matched. Contact support.' }, { status: 409 });
    }
    if (gateway.order_status !== 'PAID') {
      return NextResponse.json({ paid: false, status: String(gateway.order_status || 'PENDING') }, { status: 409 });
    }
    const now = new Date().toISOString();
    const { error: paymentError } = await supabase.from('score_payments').update({
      status: 'paid', paid_at: payment.status === 'paid' ? undefined : now,
      gateway_order_json: gateway, updated_at: now,
    }).eq('id', payment.id);
    if (paymentError) throw paymentError;
    if (report.status === 'payment_pending') {
      const { error: reportError } = await supabase.from('score_report_requests')
        .update({ status: 'paid', updated_at: now }).eq('id', requestId).eq('status', 'payment_pending');
      if (reportError) throw reportError;
    }
    return NextResponse.json({ paid: true, request_id: requestId });
  } catch (error) {
    console.error('[score/verify-payment]', error);
    return NextResponse.json({ error: 'Unable to verify payment. Please retry verification, not checkout.' }, { status: 503 });
  }
}

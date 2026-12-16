import { NextRequest, NextResponse } from 'next/server';
import { cashfreeMode, createCashfreeOrder } from '@/lib/b2c/cashfree';
import { getScorePrice } from '@/lib/score/pricing';
import { getScoreViewer } from '@/lib/score/session';
import { createAdminClient } from '@/lib/supabase/admin';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  if (process.env.SCORE_CHECKOUT_ENABLED !== 'true') return NextResponse.json({ error: 'Score checkout is not enabled.' }, { status: 503 });
  const viewerId = getScoreViewer(request);
  const body = await request.json().catch(() => null);
  const requestId = String(body?.request_id || '');
  if (!viewerId || !/^[0-9a-f-]{36}$/i.test(requestId)) return NextResponse.json({ error: 'Report session expired.' }, { status: 401 });
  try {
    const supabase = createAdminClient();
    const { data: report, error: reportError } = await supabase.from('score_report_requests')
      .select('id,mobile,status,mobile_verified_at').eq('id', requestId).eq('viewer_id', viewerId).single();
    if (reportError || !report) return NextResponse.json({ error: 'Report request not found.' }, { status: 404 });
    if (!report.mobile_verified_at) return NextResponse.json({ error: 'Mobile verification is required before payment.' }, { status: 409 });
    if (report.status !== 'ready_for_payment') return NextResponse.json({ error: 'A payment or report request already exists.' }, { status: 409 });
    const amount = await getScorePrice();
    if (Number(body?.expected_amount) !== amount) {
      return NextResponse.json({ error: 'The report price changed. Please refresh and review the new amount.' }, { status: 409 });
    }
    const orderId = `CTS_${crypto.randomUUID().replace(/-/g, '').slice(0, 20).toUpperCase()}`;
    const returnBase = process.env.SCORE_PUBLIC_URL ||
      (['localhost', '127.0.0.1'].includes(request.nextUrl.hostname) ? request.nextUrl.origin : 'https://score.credittrust.in');
    const returnUrl = `${returnBase.replace(/\/$/, '')}/?request_id=${encodeURIComponent(requestId)}&order_id={order_id}`;
    const now = new Date().toISOString();
    const { data: locked, error: lockError } = await supabase.from('score_report_requests')
      .update({ status: 'creating_order', updated_at: now }).eq('id', requestId)
      .eq('viewer_id', viewerId).eq('status', 'ready_for_payment').select('id').maybeSingle();
    if (lockError) throw lockError;
    if (!locked) return NextResponse.json({ error: 'An order is already being created for this report.' }, { status: 409 });
    const { error: paymentError } = await supabase.from('score_payments').insert({
      request_id: requestId, order_id: orderId, amount_inr: amount, currency: 'INR',
      status: 'creating', updated_at: now,
    });
    if (paymentError) throw paymentError;
    let gatewayOrder;
    try {
      gatewayOrder = await createCashfreeOrder({ orderId, amount, requestId, mobile: report.mobile, returnUrl }, 'score');
    } catch (error) {
      await Promise.all([
        supabase.from('score_payments').update({ status: 'outcome_unknown', updated_at: new Date().toISOString() }).eq('order_id', orderId).eq('status', 'creating'),
        supabase.from('score_report_requests').update({ status: 'order_needs_review', updated_at: new Date().toISOString() }).eq('id', requestId).eq('status', 'creating_order'),
      ]);
      throw error;
    }
    const { error: orderSaveError } = await supabase.from('score_payments')
      .update({ status: 'created', gateway_order_json: gatewayOrder, updated_at: new Date().toISOString() })
      .eq('order_id', orderId).eq('status', 'creating');
    if (orderSaveError) throw orderSaveError;
    const { error: statusError } = await supabase.from('score_report_requests')
      .update({ status: 'payment_pending', updated_at: new Date().toISOString() }).eq('id', requestId).eq('viewer_id', viewerId).eq('status', 'creating_order');
    if (statusError) throw statusError;
    return NextResponse.json({ request_id: requestId, order_id: orderId, amount, currency: 'INR',
      payment_session_id: gatewayOrder.payment_session_id, mode: cashfreeMode('score') },
    { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('[score/create-order]', error);
    return NextResponse.json({ error: 'Unable to start secure checkout.' }, { status: 503 });
  }
}

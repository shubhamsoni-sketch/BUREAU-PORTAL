import { createHmac, timingSafeEqual } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getCashfreeOrder } from '@/lib/b2c/cashfree';
import { createAdminClient } from '@/lib/supabase/admin';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  const secret = process.env.SCORE_CASHFREE_CLIENT_SECRET;
  if (!secret) return NextResponse.json({ error: 'Webhook unavailable' }, { status: 503 });
  const raw = await request.text();
  if (raw.length > 65536) return NextResponse.json({ error: 'Payload too large' }, { status: 413 });
  const timestamp = request.headers.get('x-webhook-timestamp') || '';
  const signature = request.headers.get('x-webhook-signature') || '';
  const expected = createHmac('sha256', secret).update(timestamp + raw).digest('base64');
  if (!/^\d+$/.test(timestamp) || signature.length !== expected.length
      || !timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
  }
  let event;
  try { event = JSON.parse(raw); } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }); }
  const orderId = String(event?.data?.order?.order_id || '');
  if (!/^CTS_[A-Z0-9]{20}$/.test(orderId)) return NextResponse.json({ received: true });
  try {
    const db = createAdminClient();
    const { data: payment, error } = await db.from('score_payments')
      .select('id,request_id,amount_inr,currency,status,paid_at').eq('order_id', orderId).maybeSingle();
    if (error) throw error;
    if (!payment) return NextResponse.json({ received: true });
    // Fetch authoritative order state; signed callbacks may be duplicated or out of order.
    const gateway = await getCashfreeOrder(orderId, 'score');
    if (Number(gateway.order_amount) !== Number(payment.amount_inr) || gateway.order_currency !== payment.currency
        || gateway.customer_details?.customer_id !== payment.request_id) {
      return NextResponse.json({ error: 'Order mismatch' }, { status: 409 });
    }
    if (gateway.order_status !== 'PAID') return NextResponse.json({ received: true });
    const now = new Date().toISOString();
    const saved = await db.from('score_payments').update({ status: 'paid', paid_at: payment.paid_at || now,
      gateway_order_json: gateway, updated_at: now }).eq('id', payment.id);
    if (saved.error) throw saved.error;
    for (const status of ['payment_pending', 'creating_order', 'order_needs_review']) {
      const updated = await db.from('score_report_requests').update({ status: 'paid', updated_at: now })
        .eq('id', payment.request_id).eq('status', status);
      if (updated.error) throw updated.error;
    }
    return NextResponse.json({ received: true });
  } catch {
    return NextResponse.json({ error: 'Reconciliation unavailable; retry webhook' }, { status: 503 });
  }
}

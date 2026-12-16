import { NextRequest, NextResponse } from 'next/server';
import { getScoreViewer } from '@/lib/score/session';
import { cashfreeMode } from '@/lib/b2c/cashfree';
import { createAdminClient } from '@/lib/supabase/admin';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  const viewerId = getScoreViewer(request);
  if (!viewerId) return NextResponse.json({ status: 'new' }, { headers: { 'Cache-Control': 'private, no-store' } });
  try {
    const supabase = createAdminClient();
    const requestId = request.nextUrl.searchParams.get('request_id');
    let query = supabase.from('score_report_requests').select('id,status').eq('viewer_id', viewerId);
    if (requestId) query = query.eq('id', requestId);
    const { data: latest, error } = await query.order('created_at', { ascending: false }).limit(1).maybeSingle();
    if (error) throw error;
    if (!latest) return NextResponse.json({ status: 'new' });
    const { data: payment } = await supabase.from('score_payments')
      .select('order_id,gateway_order_json').eq('request_id', latest.id).order('created_at', { ascending: false }).limit(1).maybeSingle();
    const gateway = payment?.gateway_order_json as { payment_session_id?: string } | null;
    const status = !requestId && latest.status === 'ready_for_payment'
      ? (await supabase.from('score_report_requests').select('id').eq('viewer_id', viewerId).eq('status', 'generated').limit(1)).data?.length
        ? 'generated' : latest.status
      : latest.status;
    return NextResponse.json({ status, request_id: latest.id, order_id: payment?.order_id || null,
      payment_session_id: latest.status === 'payment_pending' ? gateway?.payment_session_id || null : null,
      mode: cashfreeMode('score') },
      { headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return NextResponse.json({ error: 'Unable to load report status.' }, { status: 503 });
  }
}

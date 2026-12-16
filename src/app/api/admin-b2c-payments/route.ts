import { NextRequest, NextResponse } from 'next/server';
import { bearerToken, requireAdmin } from '@/lib/supabase/admin';

export async function GET(request: NextRequest) {
  const auth = await requireAdmin(bearerToken(request));
  if ('error' in auth) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
  try {
    const { data, error } = await auth.supabase
      .from('b2c_payments')
      .select('*, b2c_report_requests(full_name, email, report_id, status)')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('[admin-b2c-payments] query error:', error);
      return NextResponse.json({ success: true, payments: [], warning: error.message });
    }

    const { data: scorePayments, error: scoreError } = await auth.supabase.from('score_payments')
      .select('id,request_id,order_id,amount_inr,currency,status,paid_at,created_at')
      .order('created_at', { ascending: false });
    const ids = (scorePayments || []).map((row) => row.request_id);
    const { data: requests } = ids.length ? await auth.supabase.from('score_report_requests')
      .select('id,full_name,mobile,pan,report_id,status,normalized_json').in('id', ids) : { data: [] };
    const reports = new Map((requests || []).map((row) => [row.id, row]));
    const scoreEntries = (scorePayments || []).map((payment) => {
      const report = reports.get(payment.request_id);
      const normalized = report?.normalized_json as { consumerCreditData?: Array<{ scores?: Array<{ score?: unknown }> }> } | null;
      const rawScore = normalized?.consumerCreditData?.[0]?.scores?.[0]?.score;
      const score = rawScore === null || rawScore === undefined ? null : Number(rawScore);
      return {
        id: payment.id, request_id: payment.request_id, full_name: report?.full_name || null,
        mobile: report?.mobile || '', pan: report?.pan || null, gateway: 'cashfree',
        order_id: payment.order_id, payment_id: null, amount: Number(payment.amount_inr),
        currency: payment.currency, status: payment.status, paid_at: payment.paid_at,
        created_at: payment.created_at, source: 'score',
        b2c_report_requests: { report_id: report?.report_id || null,
          credit_score: Number.isFinite(score) ? score : null, status: report?.status || null },
      };
    });
    const payments = [...(data ?? []), ...scoreEntries]
      .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
    return NextResponse.json({ success: true, payments, ...(scoreError ? { warning: 'Score payments unavailable until migration is applied.' } : {}) });
  } catch (error: any) {
    console.error('[admin-b2c-payments] unexpected error:', error);
    return NextResponse.json({ success: true, payments: [], warning: error?.message ?? 'Unexpected error' });
  }
}

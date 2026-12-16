import { NextRequest, NextResponse } from 'next/server';
import { bearerToken, requireAdmin } from '@/lib/supabase/admin';

export async function GET(req: NextRequest) {
  const auth = await requireAdmin(bearerToken(req));
  if ('error' in auth) {
    return NextResponse.json({ success: false, error: auth.error, reports: [] }, { status: auth.status });
  }

  try {
    const { searchParams } = new URL(req.url);
    const dateFrom = searchParams.get('date_from');
    const dateTo = searchParams.get('date_to');

    let query = auth.supabase.from('b2c_report_requests').select('*').order('created_at', { ascending: false });
    if (dateFrom) query = query.gte('created_at', dateFrom);
    if (dateTo) query = query.lte('created_at', dateTo + 'T23:59:59');

    const { data, error } = await query;
    if (error) {
      console.error('[admin-b2c-reports] query error:', error);
      return NextResponse.json({ success: true, reports: [], warning: error.message });
    }

    let scoreQuery = auth.supabase.from('score_report_requests')
      .select('id,full_name,mobile,pan,dob,address,state,pincode,consent_at,status,report_id,normalized_json,api_error,created_at,updated_at')
      .order('created_at', { ascending: false });
    if (dateFrom) scoreQuery = scoreQuery.gte('created_at', dateFrom);
    if (dateTo) scoreQuery = scoreQuery.lte('created_at', dateTo + 'T23:59:59');
    const { data: scoreRows, error: scoreError } = await scoreQuery;
    const scoreReports = (scoreRows || []).map((row) => {
      const normalized = row.normalized_json as { consumerCreditData?: Array<{ scores?: Array<{ score?: unknown }> }> } | null;
      const rawScore = normalized?.consumerCreditData?.[0]?.scores?.[0]?.score;
      const parsedScore = rawScore === null || rawScore === undefined ? null : Number(rawScore);
      return {
        id: row.id, source: 'score', full_name: row.full_name, first_name: null, middle_name: null,
        last_name: null, mobile: row.mobile, email: null, pan: row.pan, dob: row.dob,
        gender: null, address: row.address, state: row.state, pin_code: row.pincode,
        consent_given: true, consent_at: row.consent_at,
        status: row.status === 'generated' ? 'report_generated' : `score_${row.status}`,
        credit_score: Number.isFinite(parsedScore) ? parsedScore : null,
        report_id: row.report_id, api_status: 'cibil_v1', api_error: row.api_error,
        created_at: row.created_at, updated_at: row.updated_at,
      };
    });
    const reports = [...(data ?? []).map((row) => ({ ...row, source: 'b2c' })), ...scoreReports]
      .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
    return NextResponse.json({ success: true, reports, ...(scoreError ? { warning: 'Score report records are unavailable until migration is applied.' } : {}) });
  } catch (error: any) {
    console.error('[admin-b2c-reports] unexpected error:', error);
    return NextResponse.json({ success: true, reports: [], warning: error?.message ?? 'Unexpected error' });
  }
}

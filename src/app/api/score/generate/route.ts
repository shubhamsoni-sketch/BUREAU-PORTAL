import { NextRequest, NextResponse } from 'next/server';
import { adaptCibilV1Report } from '@/lib/score/cibil-v1-report-adapter';
import { CibilV1OutcomeUnknownError, requestCibilV1 } from '@/lib/score/cibil-v1-provider';
import { getScoreViewer } from '@/lib/score/session';
import { createAdminClient } from '@/lib/supabase/admin';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST(request: NextRequest) {
  const viewerId = getScoreViewer(request);
  const body = await request.json().catch(() => null);
  const requestId = String(body?.request_id || '');
  if (!viewerId || !/^[0-9a-f-]{36}$/i.test(requestId)) return NextResponse.json({ error: 'Report session expired.' }, { status: 401 });
  const supabase = createAdminClient();
  const { data: report, error: readError } = await supabase.from('score_report_requests')
    .select('id,status,full_name,mobile,pan,consent_at,mobile_verified_at,report_id')
    .eq('id', requestId).eq('viewer_id', viewerId).maybeSingle();
  if (readError || !report) return NextResponse.json({ error: 'Report request not found.' }, { status: 404 });
  if (report.status === 'generated') return NextResponse.json({ ready: true, report_id: report.report_id });
  if (report.status === 'generating') return NextResponse.json({ ready: false, processing: true }, { status: 202 });
  if (report.status !== 'paid' || !report.consent_at || !report.mobile_verified_at) {
    return NextResponse.json({ error: 'Verified mobile, payment and report consent are required.' }, { status: 409 });
  }
  const { data: payment, error: paymentError } = await supabase.from('score_payments')
    .select('id').eq('request_id', requestId).eq('status', 'paid').limit(1);
  if (paymentError || !payment?.length) return NextResponse.json({ error: 'Verified payment not found.' }, { status: 409 });
  const now = new Date().toISOString();
  const { data: locked, error: lockError } = await supabase.from('score_report_requests')
    .update({ status: 'generating', generation_started_at: now, updated_at: now })
    .eq('id', requestId).eq('viewer_id', viewerId).eq('status', 'paid').select('id').maybeSingle();
  if (lockError) return NextResponse.json({ error: 'Unable to lock report request.' }, { status: 503 });
  if (!locked) return NextResponse.json({ error: 'Report is already being processed.' }, { status: 409 });
  const nameParts = report.full_name.trim().split(/\s+/);
  try {
    const provider = await requestCibilV1({
      cust_fname: nameParts[0], cust_mname: nameParts.slice(1, -1).join(' '),
      cust_lname: nameParts[nameParts.length - 1], cust_pan: report.pan, cust_phone: report.mobile,
    });
    if (!provider.ok) {
      await supabase.from('score_report_requests').update({
        status: 'provider_rejected', report_json: provider.data,
        api_error: provider.error, updated_at: new Date().toISOString(),
      }).eq('id', requestId).eq('status', 'generating');
      return NextResponse.json({ error: 'The provider could not generate your report. Contact support; do not pay again.' }, { status: 502 });
    }
    let normalized: Record<string, unknown> | null;
    try { normalized = adaptCibilV1Report(provider.data); }
    catch { normalized = null; }
    if (!normalized) {
      await supabase.from('score_report_requests').update({
        status: 'needs_review', report_json: provider.data,
        api_error: 'Provider returned a successful response that could not be displayed',
        updated_at: new Date().toISOString(),
      }).eq('id', requestId).eq('status', 'generating');
      return NextResponse.json({ error: 'Report received but needs review. Contact support; do not pay again.' }, { status: 502 });
    }
    const reportId = `CTS-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${requestId.slice(0, 8).toUpperCase()}`;
    const { error: saveError } = await supabase.from('score_report_requests').update({
      status: 'generated', report_id: reportId, report_json: provider.data,
      normalized_json: normalized, api_error: null, updated_at: new Date().toISOString(),
    }).eq('id', requestId).eq('status', 'generating');
    if (saveError) throw saveError;
    return NextResponse.json({ ready: true, report_id: reportId });
  } catch (error) {
    const unknown = error instanceof CibilV1OutcomeUnknownError;
    await supabase.from('score_report_requests').update({
      status: unknown ? 'outcome_unknown' : 'needs_review',
      api_error: error instanceof Error ? error.message : 'Report processing failed',
      updated_at: new Date().toISOString(),
    }).eq('id', requestId).eq('status', 'generating');
    console.error('[score/generate]', { requestId, unknown });
    return NextResponse.json({ error: 'Report status needs review. Do not pay or request again; contact support.' }, { status: 503 });
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { renderApprovedCreditReportPdf } from '@/lib/b2c/approved-credit-report';
import { bearerToken, requireAdmin } from '@/lib/supabase/admin';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function GET(request: NextRequest) {
  const auth = await requireAdmin(bearerToken(request));
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const id = request.nextUrl.searchParams.get('id') || '';
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: 'Invalid report ID.' }, { status: 400 });
  const { data, error } = await auth.supabase.from('score_report_requests')
    .select('id,status,full_name,normalized_json,report_id,created_at').eq('id', id).maybeSingle();
  if (error || !data || data.status !== 'generated' || !data.normalized_json) {
    return NextResponse.json({ error: 'Report not found.' }, { status: 404 });
  }
  try {
    const pdf = await renderApprovedCreditReportPdf({
      rawJson: { body: data.normalized_json }, reportId: data.report_id || data.id,
      fallbackName: data.full_name, createdAt: data.created_at,
    });
    return new NextResponse(new Uint8Array(pdf), {
      headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="credittrust-${data.report_id || data.id}.pdf"`, 'Cache-Control': 'private, no-store' },
    });
  } catch (cause) {
    console.error('[admin-score-report-pdf]', cause);
    return NextResponse.json({ error: 'Unable to generate PDF.' }, { status: 503 });
  }
}

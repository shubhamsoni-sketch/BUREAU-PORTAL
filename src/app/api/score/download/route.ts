import { NextRequest, NextResponse } from 'next/server';
import { renderApprovedCreditReportPdf } from '@/lib/b2c/approved-credit-report';
import { getScoreViewer } from '@/lib/score/session';
import { createAdminClient } from '@/lib/supabase/admin';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function GET(request: NextRequest) {
  const viewerId = getScoreViewer(request);
  const requestId = request.nextUrl.searchParams.get('request_id') || '';
  if (!viewerId || !/^[0-9a-f-]{36}$/i.test(requestId)) return NextResponse.json({ error: 'Report session expired.' }, { status: 401 });
  try {
    const { data, error } = await createAdminClient().from('score_report_requests')
      .select('id,status,full_name,normalized_json,report_id,created_at')
      .eq('id', requestId).eq('viewer_id', viewerId).maybeSingle();
    if (error || !data || data.status !== 'generated' || !data.normalized_json) {
      return NextResponse.json({ error: 'Report is not available.' }, { status: 404 });
    }
    const pdf = await renderApprovedCreditReportPdf({
      rawJson: { body: data.normalized_json }, reportId: data.report_id || data.id,
      fallbackName: data.full_name, createdAt: data.created_at,
    });
    return new NextResponse(new Uint8Array(pdf), {
      headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="credittrust-${data.report_id || data.id}.pdf"`, 'Cache-Control': 'private, no-store' },
    });
  } catch (error) {
    console.error('[score/download]', error);
    return NextResponse.json({ error: 'Unable to generate PDF.' }, { status: 503 });
  }
}

import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import ScoreDashboardPreview from '../dashboard-preview/ScoreDashboardPreview';
import { buildDashboardReport } from '../dashboard-preview/report-data';
import { readScoreViewer, scoreViewerCookie } from '@/lib/score/session';
import { createAdminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Your credit report | CreditTrust', robots: { index: false, follow: false } };

export default async function ScoreDashboard({ searchParams }: { searchParams: Promise<{ request_id?: string }> }) {
  const viewerId = readScoreViewer((await cookies()).get(scoreViewerCookie)?.value || '');
  if (!viewerId) redirect('/score');
  const { data, error } = await createAdminClient().from('score_report_requests')
    .select('id,full_name,normalized_json,created_at,report_id')
    .eq('viewer_id', viewerId).eq('status', 'generated')
    .order('created_at', { ascending: false }).limit(20);
  if (error || !data?.length || !data[0].normalized_json) redirect('/score');
  const requestedId = (await searchParams).request_id;
  const latest = requestedId
    ? data.find((row) => row.id === requestedId) || null
    : data[0];
  if (!latest?.normalized_json) redirect('/score/dashboard');
  const report = buildDashboardReport({
    response: latest.normalized_json, name: latest.full_name, reportDate: latest.created_at,
  });
  const history = data.map((entry) => ({
    id: entry.report_id || entry.id, requestId: entry.id, createdAt: entry.created_at,
    score: Number((entry.normalized_json as { consumerCreditData?: Array<{ scores?: Array<{ score?: number }> }> })?.consumerCreditData?.[0]?.scores?.[0]?.score ?? -1),
  }));
  return <ScoreDashboardPreview report={report} live history={history} requestId={latest.id} />;
}

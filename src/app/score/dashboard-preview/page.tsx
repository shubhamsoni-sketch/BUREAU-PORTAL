import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import ScoreDashboardPreview from './ScoreDashboardPreview';
import { loadLocalDashboardReport } from './report-data';

export const metadata: Metadata = {
  title: 'Score Dashboard Local Preview | CreditTrust',
  robots: { index: false, follow: false },
};

export default async function Page() {
  if (process.env.NODE_ENV !== 'development' || !process.env.CREDITTRUST_SCORE_LOCAL_REPORT_FILE) notFound();
  const report = await loadLocalDashboardReport();
  return <ScoreDashboardPreview report={report} />;
}

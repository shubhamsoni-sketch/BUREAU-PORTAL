import type { Metadata } from 'next';
import ScoreLegalPage from '../ScoreLegalPage';
import { legalDocuments } from '../legalContent';

export const metadata: Metadata = {
  title: 'Refund & Cancellation Policy | CreditTrust',
  robots: { index: false, follow: false },
};

export default function Page() {
  return <ScoreLegalPage document={legalDocuments.refund} />;
}

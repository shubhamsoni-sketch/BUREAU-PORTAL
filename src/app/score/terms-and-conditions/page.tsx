import type { Metadata } from 'next';
import ScoreLegalPage from '../ScoreLegalPage';
import { legalDocuments } from '../legalContent';

export const metadata: Metadata = {
  title: 'Terms & Conditions | CreditTrust',
  robots: { index: false, follow: false },
};

export default function Page() {
  return <ScoreLegalPage document={legalDocuments.terms} />;
}

import type { Metadata } from 'next';
import ScoreJourney from './ScoreJourney';

export const metadata: Metadata = {
  title: 'Know Your CIBIL Score | CreditTrust',
  description:
    'Understand your credit report and plan your next steps with CreditTrust. Loan approval and score improvement are not guaranteed.',
  robots: { index: false, follow: false },
};

export default function ScoreLandingPage() {
  return <ScoreJourney />;
}

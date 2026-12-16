import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  icons: {
    icon: [{ url: '/score-brand/favicon.svg?v=1', type: 'image/svg+xml' }],
    shortcut: '/score-brand/favicon.svg?v=1',
  },
};

export default function ScoreLayout({ children }: { children: ReactNode }) {
  return children;
}

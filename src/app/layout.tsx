import type { Metadata } from 'next';
import { Providers } from './providers';
import './globals.css';
import './charcoal.css';

export const metadata: Metadata = {
  title: 'Health OS',
  description: 'A private timeline of your health, routines and trends.'
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}

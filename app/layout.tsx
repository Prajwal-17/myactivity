import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Thread',
  description: 'A focused place for your tasks and projects.',
  icons: { icon: '/thread-favicon.svg' },
};

export const viewport = { themeColor: '#1b1a19', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en" className="dark"><body>{children}</body></html>;
}

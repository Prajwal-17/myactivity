import { OfflineRegistration } from '@/components/offline-status';
import type { Metadata } from 'next';
import '@fontsource-variable/inter';
import './globals.css';
export const metadata: Metadata = {
  title: 'Arc',
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Arc',
  },
  icons: { icon: '/favicon.svg', apple: '/apple-touch-icon.png' },
  description:
    'A quiet weekly planner with nested tasks, thoughtful details, and a record of what you finish.',
};
export const viewport = {
  themeColor: '#000000',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="dark">
      <body>
        <OfflineRegistration />
        {children}
      </body>
    </html>
  );
}

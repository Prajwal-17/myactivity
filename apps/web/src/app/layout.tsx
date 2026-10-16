import { AppProviders } from './providers';
import type { Metadata } from 'next';
import '@fontsource-variable/geist/wght.css';
import './globals.css';
import { themeScript } from '@/src/lib/theme-script';

export const metadata: Metadata = {
  title: 'MyActivity',
  description: 'A focused place for your tasks and projects.',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [
      { url: '/favicon.svg?v=3', type: 'image/svg+xml' },
      {
        url: '/favicon.ico?v=3',
        sizes: '16x16 32x32 48x48',
        type: 'image/x-icon',
      },
    ],
    apple: '/apple-touch-icon.png?v=3',
  },
  appleWebApp: {
    capable: true,
    title: 'MyActivity',
    statusBarStyle: 'black-translucent',
  },
};

export const viewport = {
  themeColor: '#141414',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}

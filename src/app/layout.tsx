import type { Metadata } from 'next';
import '@fontsource-variable/geist/wght.css';
import './globals.css';

export const metadata: Metadata = {
  title: 'ToDo',
  description: 'A focused place for your tasks and projects.',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: '/favicon.svg',
    apple: '/apple-touch-icon.png',
  },
  appleWebApp: {
    capable: true,
    title: 'ToDo',
    statusBarStyle: 'black-translucent',
  },
};

export const viewport = {
  themeColor: '#101014',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="dark">
      <body>{children}</body>
    </html>
  );
}

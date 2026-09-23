import type { Metadata } from 'next';
import '@fontsource-variable/nunito';
import './globals.css';
export const metadata: Metadata = {
  title: 'ToDo',
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'ToDo',
  },
  icons: { icon: '/favicon.svg', apple: '/apple-touch-icon.png' },
  description: 'A quiet place for your tasks, lists, and plans.',
};
export const viewport = {
  themeColor: 'oklch(0.18 0.008 240)',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className="dark w-full max-w-full overflow-x-clip text-base"
    >
      <body className="w-full max-w-full overflow-x-clip bg-background font-['Nunito_Variable'] text-foreground caret-signal selection:bg-primary/35 selection:text-foreground [&_svg]:shrink-0">
        {children}
      {/* impeccable-live-start */}
<script src="http://localhost:8400/live.js?token=d49306bc-51f0-4edf-b18a-97dbd8738ad2"></script>
{/* impeccable-live-end */}
</body>
    </html>
  );
}

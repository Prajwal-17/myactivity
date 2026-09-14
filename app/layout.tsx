import type { Metadata } from 'next';
import '@fontsource-variable/inter';
import './globals.css';
export const metadata: Metadata = {
  title: 'Arc',
  icons: { icon: '/favicon.svg', apple: '/apple-touch-icon.png' },
  description:
    'A quiet weekly planner with nested tasks, thoughtful details, and a record of what you finish.',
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

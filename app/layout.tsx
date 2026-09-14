import type { Metadata } from 'next';
import '@fontsource-variable/manrope';
import './globals.css';
export const metadata: Metadata = {
  title: 'Weeknote',
  icons: { icon: '/favicon.svg' },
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

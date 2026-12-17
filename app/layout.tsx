import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import '@fontsource/ibm-plex-mono/600.css';
import '@fontsource/ibm-plex-mono/700.css';
import '@fontsource/ibm-plex-sans/400.css';
import '@fontsource/ibm-plex-sans/400-italic.css';
import '@fontsource/ibm-plex-sans/500.css';
import '@fontsource/ibm-plex-sans/600.css';
import '@fontsource/ibm-plex-sans/700.css';
import { Suspense } from 'react';
import localFont from 'next/font/local';
import { ThemeProvider } from 'next-themes';
import { ConvexAuthNextjsServerProvider } from '@/lib/convex-auth';
import './globals.css';

const dDin = localFont({
  src: [
    { path: './fonts/D-DIN.otf', weight: '400', style: 'normal' },
    { path: './fonts/D-DIN-Italic.otf', weight: '400', style: 'italic' },
    { path: './fonts/D-DIN-Bold.otf', weight: '700', style: 'normal' },
  ],
  variable: '--font-d-din',
  display: 'swap',
});

export const metadata = { title: 'Logos', description: 'A Next.js app with shadcn/ui and Carbon icons' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={dDin.variable} suppressHydrationWarning>
      <body>
        <ThemeProvider attribute="class" themes={['light', 'dark', 'dark-contrast']}>
          <Suspense>
            <ConvexAuthNextjsServerProvider>{children}</ConvexAuthNextjsServerProvider>
          </Suspense>
        </ThemeProvider>
      </body>
    </html>
  );
}

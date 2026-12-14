import './globals.css';
import { Providers } from './providers';

export const metadata = { title: 'Logos', description: 'A Next.js app with Base Web and Carbon icons' };

export default function RootLayout({ children }) {
  return <html lang="en"><body><Providers>{children}</Providers></body></html>;
}

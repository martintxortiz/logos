'use client';

import { Button } from 'baseui/button';
import { HeadingLarge, ParagraphMedium } from 'baseui/typography';
import { Moon, Sun } from '@carbon/icons-react';
import { useTheme } from './providers';

export default function Home() {
  const { dark, setDark } = useTheme();
  return <main style={{ minHeight: '100vh', padding: '4rem 2rem', background: dark ? '#111' : '#fff', color: dark ? '#fff' : '#111' }}>
    <div style={{ maxWidth: '48rem', margin: '0 auto' }}>
      <HeadingLarge>Logos</HeadingLarge>
      <ParagraphMedium>Next.js is ready with Base Web and Carbon icons.</ParagraphMedium>
      <Button onClick={() => setDark(!dark)} startEnhancer={() => dark ? <Sun size={20} /> : <Moon size={20} />}>
        Switch to {dark ? 'light' : 'dark'} theme
      </Button>
    </div>
  </main>;
}


import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { components as orgComponents } from './org-components.tsx';
import { Page } from './components/Page.tsx';
import { site } from './site.ts';

/**
 * Dev entry: renders one page so you can edit org content with HMR. It picks
 * the newest entry (first in the list). The full multi-page output (index +
 * every entry) is produced at build time by entry-ssr.tsx.
 */
const devPage = () => {
  const { entries } = site;
  if (entries.length === 0) {
    return (
      <Page site={site} indexHref="index.html">
        <p>
          No entries yet. Add an <code>.org</code> file under <code>org/</code>.
        </p>
      </Page>
    );
  }
  const entry = entries[0];
  const Body = entry.Component;
  return (
    <Page site={site} indexHref="index.html" date={entry.date ?? undefined}>
      <Body components={orgComponents} />
    </Page>
  );
};

createRoot(document.getElementById('page-content')!).render(
  <StrictMode>{devPage()}</StrictMode>,
);

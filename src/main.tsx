import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { components as orgComponents } from './org-components.tsx';
import { Page } from './components/Page.tsx';
import { sites } from './site.ts';

/**
 * Dev entry: renders one page so you can edit org content with HMR. It picks
 * the first document of the first site. The full multi-page output (index +
 * every document) is produced at build time by entry-ssr.tsx.
 */
const devPage = () => {
  const site = sites[0];
  if (!site || site.documents.length === 0) {
    return (
      <Page
        site={{ id: 'org-ssg', name: 'org-ssg', basePath: '', documents: [] }}
        indexHref="index.html"
      >
        <p>
          No site documents found. Add an <code>.org</code> file under{' '}
          <code>sites/&lt;site&gt;/</code>.
        </p>
      </Page>
    );
  }
  const doc = site.documents[0];
  const Body = doc.Component;
  return (
    <Page site={site} indexHref="../index.html">
      <Body components={orgComponents} />
    </Page>
  );
};

createRoot(document.getElementById('page-content')!).render(
  <StrictMode>{devPage()}</StrictMode>,
);

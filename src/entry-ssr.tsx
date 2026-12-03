import { renderToString } from 'react-dom/server';
import { components as orgComponents } from './org-components.tsx';
import { Page } from './components/Page.tsx';
import { IndexPage } from './components/IndexPage.tsx';
import { SITE_NAME, site } from './site.ts';

/**
 * A fully rendered page ready to be written to disk by make-static.mjs.
 */
export interface GeneratedPage {
  /** Output path relative to the dist root, e.g. "hello-world/index.html". */
  path: string;
  /** Rendered body HTML, placed inside <div id="page-content">. */
  html: string;
  /** Content of the <title> element. */
  title: string;
  /** Content of the <meta name="description"> element (may be empty). */
  description: string;
}

/** Depth of an entry page below the site root, from its slug. */
const depthOf = (slug: string): number => (slug ? slug.split('/').length : 0);

/** Relative link from a page at the given slug back to the site index. */
const indexHrefFor = (slug: string): string => {
  const depth = depthOf(slug);
  return depth > 0 ? '../'.repeat(depth) + 'index.html' : 'index.html';
};

const pages: GeneratedPage[] = [];

// The site index at "/": a listing of every entry, newest first.
pages.push({
  path: 'index.html',
  title: SITE_NAME,
  description: `${SITE_NAME} — all entries, newest first.`,
  html: renderToString(
    <Page site={site} indexHref="index.html">
      <IndexPage site={site} />
    </Page>,
  ),
});

// One page per entry.
for (const entry of site.entries) {
  const Body = entry.Component;
  pages.push({
    path: `${entry.slug}/index.html`,
    title: `${SITE_NAME} — ${entry.title}`,
    description: entry.description,
    html: renderToString(
      <Page
        site={site}
        indexHref={indexHrefFor(entry.slug)}
        date={entry.date ?? undefined}
      >
        <Body components={orgComponents} />
      </Page>,
    ),
  });
}

// One page per named page (pages/): an org document or a React component,
// routed separately from the entries, under /pages/.
for (const page of site.pages) {
  const Body = page.Component;
  pages.push({
    path: `pages/${page.slug}/index.html`,
    title: `${SITE_NAME} — ${page.title}`,
    description: page.description,
    html: renderToString(
      <Page site={site} indexHref={indexHrefFor(`pages/${page.slug}`)}>
        <Body components={orgComponents} />
      </Page>,
    ),
  });
}

export { pages };

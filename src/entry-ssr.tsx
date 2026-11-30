import { renderToString } from 'react-dom/server';
import { components as orgComponents } from './org-components.tsx';
import { Page } from './components/Page.tsx';
import { IndexPage } from './components/IndexPage.tsx';
import { sites } from './site.ts';

/** A site, as needed by make-static.mjs for the root index page. */
export interface GeneratedSite {
  /** Human-readable name shown at the root, e.g. "Starter". */
  name: string;
  /** URL prefix for the site, e.g. "starter/". */
  basePath: string;
}

/**
 * A fully rendered page ready to be written to disk by make-static.mjs.
 */
export interface GeneratedPage {
  /** Output path relative to the dist root, e.g. "starter/about/index.html". */
  path: string;
  /** Rendered body HTML, placed inside <div id="page-content">. */
  html: string;
  /** Content of the <title> element. */
  title: string;
  /** Content of the <meta name="description"> element (may be empty). */
  description: string;
}

/** Depth of a document page below the site root, from its slug. */
const depthOf = (slug: string): number => (slug ? slug.split('/').length : 0);

/** Relative link from a page at the given slug back to the site index. */
const indexHrefFor = (slug: string): string => {
  const depth = depthOf(slug);
  return depth > 0 ? '../'.repeat(depth) + 'index.html' : 'index.html';
};

const pages: GeneratedPage[] = [];

for (const site of sites) {
  // The site's index page: a listing of every document on the site.
  pages.push({
    path: `${site.basePath}index.html`,
    title: `${site.name} — Index`,
    description: `Index of the ${site.name} site.`,
    html: renderToString(
      <Page site={site} indexHref="index.html">
        <IndexPage site={site} />
      </Page>,
    ),
  });

  // One page per document on the site.
  for (const doc of site.documents) {
    const Body = doc.Component;
    pages.push({
      path: `${site.basePath}${doc.href}`,
      title: `${site.name} — ${doc.title}`,
      description: doc.description,
      html: renderToString(
        <Page site={site} indexHref={indexHrefFor(doc.slug)}>
          <Body components={orgComponents} />
        </Page>,
      ),
    });
  }
}

/** Sites for the root index page (name + output path prefix). */
const siteList: GeneratedSite[] = sites.map((site) => ({
  name: site.name,
  basePath: site.basePath,
}));

export { pages, siteList };

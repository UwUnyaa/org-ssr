import type { ComponentType, ReactNode } from 'react';

/**
 * A component that renders a page. Both orga-compiled org documents and
 * hand-written React components satisfy this shape: orga pages consume the
 * shared components map (see org-components.tsx), and plain React
 * components simply ignore the prop.
 */
export type PageComponent = ComponentType<{
  components?: Record<string, ComponentType<{ children?: ReactNode }>>;
}>;

/**
 * A page under pages/: a named, fixed page of the site, either an org
 * document (compiled by orga) or a hand-written React component. Pages are
 * routed separately from entries, under /pages/, and are not part of the
 * dated entry index. They are listed on `site.pages` with their name and
 * link, so they can be added to navigation (e.g. the header).
 */
export interface SitePage {
  /** URL-safe slug relative to the pages/ directory (e.g. "about"). */
  slug: string;
  /** Human-readable name shown in navigation (e.g. "About"). */
  title: string;
  /** One-line description shown in navigation (may be empty). */
  description: string;
  /** Output href relative to the site root, e.g. "pages/about/index.html". */
  href: string;
  /**
   * Whether this page is an inert org document ("org") or a hand-written
   * React component ("react"). React pages can render the entry listing, so
   * they are invalidated when the entry set changes; org pages cannot.
   */
  kind: 'org' | 'react';
  /** The React component that renders this page. */
  Component: PageComponent;
}

/**
 * Every file in pages/ becomes a page. Three views of the same files:
 * the default export of each file (the page component, orga-compiled for
 * .org documents), the .org documents also read as raw text (?raw) so the
 * title/description can be pulled out of the front matter, and the .tsx/
 * .jsx modules whole, so their named title/description exports can be read.
 */
const pageComponents = import.meta.glob('../pages/**/*.{org,tsx,jsx}', {
  eager: true,
  import: 'default',
}) as Record<string, PageComponent>;

const orgPageSources = import.meta.glob('../pages/**/*.org', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

const reactPageModules = import.meta.glob('../pages/**/*.{tsx,jsx}', {
  eager: true,
}) as Record<string, { title?: unknown; description?: unknown }>;

/** import.meta.glob paths are relative to this file, in src/. */
const PAGES_PREFIX = '../pages/';

/** The file extensions that make a file under pages/ a page. */
const PAGE_EXTENSIONS = ['.org', '.tsx', '.jsx'];

/**
 * Split a glob key into a page slug. pages/ holds the site's pages; the
 * slug is the file path inside it, minus the file extension. Returns null
 * for files that do not match the expected layout.
 */
const splitKey = (key: string): string | null => {
  if (!key.startsWith(PAGES_PREFIX)) {
    return null;
  }
  const file = key.slice(PAGES_PREFIX.length);
  const extension = PAGE_EXTENSIONS.find((ext) => file.endsWith(ext));
  if (extension === undefined) {
    return null;
  }
  return file.slice(0, -extension.length);
};

/** "notes/ideas" -> "Ideas" (fallback display name). */
const humanize = (slug: string): string => {
  const leaf = slug.split('/').pop() ?? slug;
  return leaf
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();
};

/** A named string export of a page module, or undefined. */
const textOf = (value: unknown): string | undefined =>
  typeof value === 'string' && value !== '' ? value : undefined;

/**
 * A page's name and description. Org documents read them from the front
 * matter (the same # Title: / # Description: convention as entries); React
 * components may declare them as named exports. The title falls back to
 * the humanized slug, the description to empty.
 */
const metaFor = (
  key: string,
  slug: string,
): { title: string; description: string } => {
  if (key.endsWith('.org')) {
    const raw = orgPageSources[key] ?? '';
    const title = /^#\s*Title:\s*(.+)$/m.exec(raw)?.[1]?.trim();
    const description =
      /^#\s*Description:\s*(.+)$/m.exec(raw)?.[1]?.trim() ||
      /^:Description:\s*(.+)$/m.exec(raw)?.[1]?.trim();
    return { title: title || humanize(slug), description: description ?? '' };
  }
  const meta = reactPageModules[key] ?? {};
  return {
    title: textOf(meta.title) ?? humanize(slug),
    description: textOf(meta.description) ?? '',
  };
};

/**
 * Pages are a fixed set (no dates), so they are listed in a stable
 * alphabetical order by slug — a natural order for a navigation menu.
 */
const bySlug = (a: SitePage, b: SitePage): number =>
  a.slug.localeCompare(b.slug, undefined, { sensitivity: 'base' });

/**
 * Discover the site's pages from the pages/ directory: every .org, .tsx,
 * or .jsx file is a page, named and routed by its slug under /pages/.
 */
const discoverPages = (): SitePage[] => {
  const pages: SitePage[] = [];
  for (const key of Object.keys(pageComponents)) {
    const slug = splitKey(key);
    if (slug === null) {
      continue;
    }
    const { title, description } = metaFor(key, slug);
    pages.push({
      slug,
      title,
      description,
      kind: key.endsWith('.org') ? 'org' : 'react',
      href: `pages/${slug}/index.html`,
      Component: pageComponents[key],
    });
  }
  return pages.sort(bySlug);
};

/** The site's pages, alphabetical by slug. */
export const pages: SitePage[] = discoverPages();

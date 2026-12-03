import type { ComponentType, ReactNode } from 'react';
import entryDates from 'virtual:org-ssg-entry-dates';
import { pages, type SitePage } from './pages.ts';

/**
 * An org-mode page as compiled by orga: a React component that accepts the
 * shared org component map (see org-components.tsx).
 */
export type OrgPageComponent = ComponentType<{
  components?: Record<string, ComponentType<{ children?: ReactNode }>>;
}>;

/** A single entry: one .org file in org/, shown as a page on the site. */
export interface Entry {
  /**
   * URL-safe slug, relative to the site root. Plain for top-level entries
   * (e.g. "hello-world"), slash-separated for nested ones (e.g. "notes/x").
   */
  slug: string;
  /** Human-readable title shown in the index and in <title>. */
  title: string;
  /** One-line description shown in the index (may be empty). */
  description: string;
  /**
   * When the entry was last written, as an ISO 8601 string, from the write
   * time (mtime) of the source document. Null when unknown.
   */
  date: string | null;
  /** Output href relative to the site root, e.g. "hello-world/index.html". */
  href: string;
  /** The compiled React component that renders this entry. */
  Component: OrgPageComponent;
}

/**
 * The site: the name shown in the header and footer, its entries (org
 * documents, newest first), and its named pages (for navigation).
 */
export interface Site {
  name: string;
  entries: Entry[];
  /**
   * The site's named pages (pages/), each with its name (title) and link
   * (href) — the list to render into navigation, e.g. the header.
   */
  pages: SitePage[];
}

/**
 * Name of the website, shown in the header, footer, and page titles.
 * Change this to give the site its own name.
 */
export const SITE_NAME = 'org-ssg';

/**
 * Every .org file is compiled by orga (default import) and also read as raw
 * text (?raw) so we can pull the title/description out of the front matter.
 * Both maps are keyed by the same import.meta.glob paths.
 */
const componentModules = import.meta.glob('../org/**/*.org', {
  eager: true,
  import: 'default',
}) as Record<string, OrgPageComponent>;

const sourceModules = import.meta.glob('../org/**/*.org', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

/** import.meta.glob paths are relative to this file, in src/. */
const ORG_PREFIX = '../org/';

/**
 * Split a glob key into an entry slug. org/ holds the site's entries; the
 * slug is the file path inside it (minus the .org extension). Returns null
 * for files that do not match the expected layout.
 */
const splitKey = (key: string): string | null => {
  if (!key.startsWith(ORG_PREFIX)) {
    return null;
  }
  const file = key.slice(ORG_PREFIX.length);
  if (!file.endsWith('.org')) {
    return null;
  }
  return file.slice(0, -'.org'.length);
};

/** "notes/ideas" -> "Ideas" (fallback display name). */
const humanize = (slug: string): string => {
  const leaf = slug.split('/').pop() ?? slug;
  return leaf
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();
};

/**
 * Pull the title and description out of the org front matter. Both are read
 * from org comment lines (# Title:, # Description:), with the properties-block
 * form (:Description:) supported as a fallback.
 */
const parseMeta = (
  raw: string,
  slug: string,
): {
  title: string;
  description: string;
} => {
  const title = /^#\s*Title:\s*(.+)$/m.exec(raw)?.[1]?.trim();
  const description =
    /^#\s*Description:\s*(.+)$/m.exec(raw)?.[1]?.trim() ||
    /^:Description:\s*(.+)$/m.exec(raw)?.[1]?.trim();
  return {
    title: title || humanize(slug),
    description: description ?? '',
  };
};

/**
 * Default listing order: newest first. Entries are dated by the write time
 * of their source document; entries without a known date come last, with
 * the title as a tiebreak.
 */
const byDateDesc = (a: Entry, b: Entry): number => {
  if (a.date !== null && b.date !== null) {
    // ISO 8601 strings compare chronologically.
    const diff = b.date.localeCompare(a.date);
    if (diff !== 0) {
      return diff;
    }
  } else if ((a.date === null) !== (b.date === null)) {
    return a.date === null ? 1 : -1;
  }
  return a.title.localeCompare(b.title, undefined, { sensitivity: 'base' });
};

/** Format an entry date for display, e.g. "Nov 30, 2026". */
export const formatDate = (iso: string): string =>
  new Intl.DateTimeFormat('en', { dateStyle: 'medium' }).format(new Date(iso));

/**
 * Discover the site's entries from the org/ directory, dated by the write
 * time of each source document, and sorted newest first.
 */
const discoverEntries = (): Entry[] => {
  const entries: Entry[] = [];
  for (const key of Object.keys(componentModules)) {
    const slug = splitKey(key);
    if (slug === null) {
      continue;
    }
    const { title, description } = parseMeta(sourceModules[key] ?? '', slug);
    entries.push({
      slug,
      title,
      description,
      // Glob keys are relative to src/; the date map is keyed relative to
      // the repository root.
      date: entryDates[key.replace(/^\.\.\//, '')] ?? null,
      href: `${slug}/index.html`,
      Component: componentModules[key],
    });
  }
  return entries.sort(byDateDesc);
};

/** The site: its name, its entries newest first, and its pages. */
export const site: Site = {
  name: SITE_NAME,
  entries: discoverEntries(),
  pages,
};

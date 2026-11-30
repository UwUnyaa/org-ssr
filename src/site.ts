import type { ComponentType, ReactNode } from 'react';

/**
 * An org-mode page as compiled by orga: a React component that accepts the
 * shared org component map (see org-components.tsx).
 */
export type OrgPageComponent = ComponentType<{
  components?: Record<string, ComponentType<{ children?: ReactNode }>>;
}>;

/** A single document (one .org file) belonging to a site. */
export interface SiteDocument {
  /**
   * URL-safe slug, relative to the site root. Plain for top-level docs
   * (e.g. "about"), slash-separated for nested ones (e.g. "guides/install").
   */
  slug: string;
  /** Human-readable title shown in the index and in <title>. */
  title: string;
  /** One-line description shown in the index (may be empty). */
  description: string;
  /** Output href relative to the site root, e.g. "about/index.html". */
  href: string;
  /** The compiled React component that renders this document. */
  Component: OrgPageComponent;
}

/** A site: a directory under sites/ holding one or more documents. */
export interface Site {
  /** Site id, the directory name under sites/ (e.g. "starter"). */
  id: string;
  /** Human-readable name shown in the header and footer. */
  name: string;
  /** URL prefix for every page in this site, e.g. "starter/". */
  basePath: string;
  documents: SiteDocument[];
}

/**
 * Every .org file is compiled by orga (default import) and also read as raw
 * text (?raw) so we can pull the title/description out of the front matter.
 * Both maps are keyed by the same import.meta.glob paths.
 */
const componentModules = import.meta.glob('../sites/**/*.org', {
  eager: true,
  import: 'default',
}) as Record<string, OrgPageComponent>;

const sourceModules = import.meta.glob('../sites/**/*.org', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

/** import.meta.glob paths are relative to this file, in src/. */
const SITES_PREFIX = '../sites/';

/**
 * Split a glob key into a site id and a slug. A site is a directory under
 * sites/; the slug is the file path inside it (minus the .org extension).
 * Returns null for files that do not match the expected layout.
 */
const splitKey = (key: string): { siteId: string; slug: string } | null => {
  if (!key.startsWith(SITES_PREFIX)) {
    return null;
  }
  const rel = key.slice(SITES_PREFIX.length);
  const slash = rel.indexOf('/');
  if (slash === -1) {
    return null;
  }
  const siteId = rel.slice(0, slash);
  const file = rel.slice(slash + 1);
  if (!file.endsWith('.org')) {
    return null;
  }
  return { siteId, slug: file.slice(0, -'.org'.length) };
};

/** "guides/getting-started" -> "Getting Start" (fallback display name). */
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

const byTitle = (a: SiteDocument, b: SiteDocument): number =>
  a.title.localeCompare(b.title, undefined, { sensitivity: 'base' });

/** Discover every site and its documents from the sites/ directory. */
const discoverSites = (): Site[] => {
  const bySite = new Map<string, SiteDocument[]>();

  for (const key of Object.keys(componentModules)) {
    const parts = splitKey(key);
    if (parts === null) {
      continue;
    }
    const { title, description } = parseMeta(
      sourceModules[key] ?? '',
      parts.slug,
    );
    const docs = bySite.get(parts.siteId) ?? [];
    docs.push({
      slug: parts.slug,
      title,
      description,
      href: `${parts.slug}/index.html`,
      Component: componentModules[key],
    });
    bySite.set(parts.siteId, docs);
  }

  return [...bySite.entries()]
    .map(([id, documents]) => ({
      id,
      name: humanize(id),
      basePath: `${id}/`,
      documents: [...documents].sort(byTitle),
    }))
    .sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }),
    );
};

/** All discovered sites, with their documents sorted by title. */
export const sites: Site[] = discoverSites();

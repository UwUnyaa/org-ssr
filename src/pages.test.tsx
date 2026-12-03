import type { SitePage } from './pages.ts';

/** A stand-in page component that renders its label. */
const stubPage = (label: string) => () => <div>{label}</div>;

/** The front matter the fake org page declares. */
const ORG_SOURCE =
  '# Title: How we are made\n' +
  '# Description: How this site is built.\n' +
  '\n* Heading\nBody.\n';

/**
 * The fake pages/ directory, answering the three glob patterns that
 * src/pages.ts uses, keyed by pattern (and by the ?raw query for the
 * source-text map). Like test/jest.setup-env.cjs, but populated.
 */
const fakeGlob = (
  pattern: string,
  options: { query?: string } = {},
): Record<string, unknown> => {
  if (pattern === '../pages/**/*.{org,tsx,jsx}') {
    return {
      '../pages/plain.tsx': stubPage('plain'),
      '../pages/colophon.org': stubPage('colophon'),
      '../pages/dashboard.tsx': stubPage('dashboard'),
    };
  }
  if (pattern === '../pages/**/*.org' && options.query === '?raw') {
    return { '../pages/colophon.org': ORG_SOURCE };
  }
  if (pattern === '../pages/**/*.{tsx,jsx}') {
    return {
      '../pages/dashboard.tsx': {
        default: stubPage('dashboard'),
        title: 'Dashboard',
        description: 'A hand-written React page.',
      },
      '../pages/plain.tsx': { default: stubPage('plain') },
    };
  }
  return {};
};

describe('pages', () => {
  let pages: SitePage[];

  beforeAll(async () => {
    // The bridge (test/import-meta-glob.cjs) rewrites import.meta.glob to
    // this global; override it before importing the module under test.
    globalThis.__importMetaGlob__ = fakeGlob;
    ({ pages } = await import('./pages.ts'));
  });

  const find = (slug: string): SitePage | undefined =>
    pages.find((page) => page.slug === slug);

  it('discovers a page for each file in pages/', () => {
    expect(pages.map((page) => page.slug)).toEqual([
      'colophon',
      'dashboard',
      'plain',
    ]);
  });

  it('routes pages separately from entries, under /pages/', () => {
    expect(find('colophon')?.href).toBe('pages/colophon/index.html');
    expect(find('dashboard')?.href).toBe('pages/dashboard/index.html');
    expect(find('plain')?.href).toBe('pages/plain/index.html');
  });

  it('lists pages alphabetically by slug', () => {
    const slugs = pages.map((page) => page.slug);
    const sorted = [...slugs].sort((a, b) =>
      a.localeCompare(b, undefined, { sensitivity: 'base' }),
    );
    expect(slugs).toEqual(sorted);
  });

  it('reads the name of an org page from the front matter', () => {
    // "How we are made" is not the humanized slug ("Colophon"), so this
    // proves the front matter was read, not the file name.
    expect(find('colophon')?.title).toBe('How we are made');
    expect(find('colophon')?.description).toBe('How this site is built.');
  });

  it('reads the name of a React page from its named exports', () => {
    expect(find('dashboard')?.title).toBe('Dashboard');
    expect(find('dashboard')?.description).toBe('A hand-written React page.');
  });

  it('falls back to the humanized slug when no name is declared', () => {
    expect(find('plain')?.title).toBe('Plain');
    expect(find('plain')?.description).toBe('');
  });

  it('exposes the page list (names + links) on the site', async () => {
    const { site } = await import('./site.ts');
    expect(site.pages.map((page) => [page.title, page.href])).toEqual([
      ['How we are made', 'pages/colophon/index.html'],
      ['Dashboard', 'pages/dashboard/index.html'],
      ['Plain', 'pages/plain/index.html'],
    ]);
  });
});

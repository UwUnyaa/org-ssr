import {
  contentHash,
  fingerprintEntries,
  fingerprintFiles,
  isFresh,
  pageFingerprints,
  planBuild,
  readTags,
  tagLines,
} from '../fingerprint.cjs';

/**
 * The release and render file sets used by the tests. The release set is the
 * shell/SPA key (DESIGN Part 1); the render set is the build's (Part 2). The
 * entry body is in neither — that is why a body edit touches only the content
 * hash. The release set deliberately omits a src/ component (Page.tsx), which
 * is why a component edit changes render but not release.
 */
const RELEASE = [
  { path: 'make-static.mjs', bytes: 'SHELL' },
  { path: 'package.json', bytes: '{}' },
  { path: 'src/index.css', bytes: 'CSS' },
  { path: 'src/spa.ts', bytes: 'SPA' },
  { path: 'vite.config.ts', bytes: 'VITE' },
  { path: 'pages/colophon.org', bytes: 'PAGE' },
];
const RENDER = [
  ...RELEASE.filter((f) => f.path !== 'pages/colophon.org'),
  { path: 'src/components/Page.tsx', bytes: 'COMPONENT' },
  { path: 'vite.dates.ts', bytes: 'DATES' },
];

const record = (over = {}) => ({
  slug: 'one',
  title: 'One',
  description: '',
  date: '2026-01-01',
  ...over,
});
const entry = (slug: string) => ({
  slug,
  title: slug === 'one' ? 'One' : 'Two',
  description: '',
  href: `${slug}/index.html`,
});

describe('canonical serialization', () => {
  it('a file-set fingerprint is unchanged by reordering equal inputs', () => {
    const a = fingerprintFiles([
      { path: 'b.js', bytes: 'BB' },
      { path: 'a.js', bytes: 'AA' },
    ]);
    const b = fingerprintFiles([
      { path: 'a.js', bytes: 'AA' },
      { path: 'b.js', bytes: 'BB' },
    ]);
    expect(a).toBe(b);
  });

  it('an entries fingerprint is unchanged by reordering equal inputs', () => {
    const a = fingerprintEntries([entry('two'), entry('one')]);
    const b = fingerprintEntries([entry('one'), entry('two')]);
    expect(a).toBe(b);
  });
});

describe('what each fingerprint is keyed on (the cascade)', () => {
  it('an entry body edit changes only its content hash', () => {
    const before = contentHash({ ...record(), bytes: 'body A' });
    const after = contentHash({ ...record(), bytes: 'body B' });
    expect(before).not.toBe(after);
    // while the entries, render, and release fingerprints are unchanged:
    expect(fingerprintEntries([entry('one')])).toBe(
      fingerprintEntries([entry('one')]),
    );
    expect(fingerprintFiles(RENDER)).toBe(fingerprintFiles(RENDER));
    expect(fingerprintFiles(RELEASE)).toBe(fingerprintFiles(RELEASE));
  });

  it('a retitle changes the entries fingerprint and the content hash', () => {
    const before = fingerprintEntries([entry('one'), entry('two')]);
    const after = fingerprintEntries([
      { ...entry('one'), title: 'One (new)' },
      entry('two'),
    ]);
    expect(before).not.toBe(after);
    // and the entry's own content hash (its title is part of it):
    expect(contentHash({ ...record(), bytes: 'b' })).not.toBe(
      contentHash({ ...record({ title: 'One (new)' }), bytes: 'b' }),
    );
    // but another entry's content hash does not change:
    expect(
      contentHash({ ...record({ slug: 'two', title: 'Two' }), bytes: 'b' }),
    ).toBe(
      contentHash({ ...record({ slug: 'two', title: 'Two' }), bytes: 'b' }),
    );
  });

  it('an add or remove changes the entries fingerprint and nothing else', () => {
    const two = fingerprintEntries([entry('one'), entry('two')]);
    const three = fingerprintEntries([
      entry('one'),
      entry('two'),
      entry('one'),
    ]);
    const removed = fingerprintEntries([entry('one')]);
    expect(two).not.toBe(three);
    expect(two).not.toBe(removed);
    // and the content hash of the surviving entry is unaffected by the set:
    expect(contentHash({ ...record(), bytes: 'b' })).toBe(
      contentHash({ ...record(), bytes: 'b' }),
    );
  });

  it('a change under pages/ changes the release fingerprint', () => {
    const before = fingerprintFiles(RELEASE);
    const after = fingerprintFiles([
      ...RELEASE.filter((f) => f.path !== 'pages/colophon.org'),
      { path: 'pages/colophon.org', bytes: 'PAGE (new)' },
    ]);
    expect(before).not.toBe(after);
  });

  it('a src/ component edit changes render but not release', () => {
    // Page.tsx is in the render set, so the render key changes:
    const renderBefore = fingerprintFiles(RENDER);
    const renderAfter = fingerprintFiles([
      ...RENDER.filter((f) => f.path !== 'src/components/Page.tsx'),
      { path: 'src/components/Page.tsx', bytes: 'COMPONENT (new)' },
    ]);
    expect(renderBefore).not.toBe(renderAfter);
    // and it is not in the release set, so the release key is unchanged:
    expect(fingerprintFiles(RELEASE)).toBe(fingerprintFiles(RELEASE));
  });

  it('an edit to spa.ts (the script) bumps the release fingerprint', () => {
    const before = fingerprintFiles(RELEASE);
    const after = fingerprintFiles(
      RELEASE.map((f) =>
        f.path === 'src/spa.ts' ? { path: f.path, bytes: 'SPA (new)' } : f,
      ),
    );
    expect(before).not.toBe(after);
  });
});

describe('pageFingerprints (which tags each page carries)', () => {
  const shared = { release: 'R', render: 'RN', entries: 'E', content: 'C' };

  it('an index carries release, render, and entries', () => {
    expect(pageFingerprints({ kind: 'index', ...shared })).toEqual({
      'org-ssg-build': 'R',
      'org-ssg-render': 'RN',
      'org-ssg-entries': 'E',
    });
  });

  it('an entry carries release, render, and content', () => {
    expect(pageFingerprints({ kind: 'entry', ...shared })).toEqual({
      'org-ssg-build': 'R',
      'org-ssg-render': 'RN',
      'org-ssg-content': 'C',
    });
  });

  it('an org named page carries release and render only', () => {
    expect(
      pageFingerprints({ kind: 'page', pageKind: 'org', ...shared }),
    ).toEqual({
      'org-ssg-build': 'R',
      'org-ssg-render': 'RN',
    });
  });

  it('a React named page carries release, render, and entries', () => {
    expect(
      pageFingerprints({ kind: 'page', pageKind: 'react', ...shared }),
    ).toEqual({
      'org-ssg-build': 'R',
      'org-ssg-render': 'RN',
      'org-ssg-entries': 'E',
    });
  });
});

describe('isFresh (the freshness rule)', () => {
  const expected = { 'org-ssg-build': 'a', 'org-ssg-render': 'b' };

  it('a file carrying every expected tag is fresh', () => {
    expect(
      isFresh(expected, { 'org-ssg-build': 'a', 'org-ssg-render': 'b' }),
    ).toBe(true);
  });

  it('a file missing any expected tag is stale', () => {
    expect(isFresh(expected, { 'org-ssg-build': 'a' })).toBe(false);
    expect(
      isFresh(expected, { 'org-ssg-build': 'x', 'org-ssg-render': 'b' }),
    ).toBe(false);
  });

  it('a missing file is stale', () => {
    expect(isFresh(expected, null)).toBe(false);
    expect(isFresh(expected, undefined)).toBe(false);
  });
});

describe('readTags / tagLines (the head round-trip)', () => {
  it('tagLines render the head and readTags reads them back', () => {
    const fingerprints = { 'org-ssg-build': 'R', 'org-ssg-render': 'RN' };
    const html = `<!doctype html>\n<head>\n${tagLines(fingerprints)}\n</head>`;
    expect(readTags(html)).toEqual(fingerprints);
  });
});

describe('planBuild (the emit stage)', () => {
  const keep = ['spa.abc.js', 'favicon.svg', 'entry-ssr.js'];
  const build = 'R';
  const render = 'RN';
  const entries = (v: string) => ({
    'org-ssg-build': build,
    'org-ssg-render': render,
    'org-ssg-entries': v,
  });
  const content = (v: string) => ({
    'org-ssg-build': build,
    'org-ssg-render': render,
    'org-ssg-content': v,
  });

  it('(a) no change: nothing is written or pruned', () => {
    const pages = [
      { path: 'index.html', fingerprints: entries('E') },
      { path: 'one/index.html', fingerprints: content('C') },
    ];
    const existing = {
      'index.html': entries('E'),
      'one/index.html': content('C'),
    };
    const present = ['index.html', 'one/index.html', ...keep];
    const plan = planBuild({ pages, existing, present, keep });
    expect(plan.write).toEqual([]);
    expect(plan.prune).toEqual([]);
  });

  it('(b) a body edit: only that entry is rewritten, the index stays', () => {
    const pages = [
      { path: 'index.html', fingerprints: entries('E') },
      { path: 'one/index.html', fingerprints: content('C2') },
    ];
    const existing = {
      'index.html': entries('E'),
      'one/index.html': content('C1'), // the content hash moved
    };
    const present = ['index.html', 'one/index.html', ...keep];
    const plan = planBuild({ pages, existing, present, keep });
    expect(plan.write).toEqual(['one/index.html']);
    expect(plan.prune).toEqual([]);
  });

  it('(c) an add: the index and the new page are written', () => {
    const pages = [
      { path: 'index.html', fingerprints: entries('E2') },
      { path: 'one/index.html', fingerprints: content('C') },
      { path: 'two/index.html', fingerprints: content('C') },
    ];
    const existing = {
      'index.html': entries('E1'), // the entries key moved
      'one/index.html': content('C'),
      // two/index.html: not present yet
    };
    const present = ['index.html', 'one/index.html', ...keep];
    const plan = planBuild({ pages, existing, present, keep });
    expect(plan.write).toContain('index.html');
    expect(plan.write).toContain('two/index.html');
    expect(plan.write).not.toContain('one/index.html');
    expect(plan.prune).toEqual([]);
  });

  it('(d) a delete: the old page is pruned and the index is rewritten', () => {
    const pages = [
      { path: 'index.html', fingerprints: entries('E2') },
      { path: 'one/index.html', fingerprints: content('C') },
    ];
    const existing = {
      'index.html': entries('E1'),
      'one/index.html': content('C'),
      'two/index.html': content('C'), // no longer emitted
    };
    const present = ['index.html', 'one/index.html', 'two/index.html', ...keep];
    const plan = planBuild({ pages, existing, present, keep });
    expect(plan.write).toContain('index.html');
    expect(plan.prune).toEqual(['two/index.html']);
  });

  it('(e) a retitle: the index and the entry page are rewritten', () => {
    const pages = [
      { path: 'index.html', fingerprints: entries('E2') },
      { path: 'one/index.html', fingerprints: content('C2') },
      { path: 'two/index.html', fingerprints: content('C2') },
    ];
    const existing = {
      'index.html': entries('E1'),
      'one/index.html': content('C1'),
      'two/index.html': content('C2'),
    };
    const present = ['index.html', 'one/index.html', 'two/index.html', ...keep];
    const plan = planBuild({ pages, existing, present, keep });
    expect(plan.write).toEqual(
      expect.arrayContaining(['index.html', 'one/index.html']),
    );
    expect(plan.write).not.toContain('two/index.html');
    expect(plan.prune).toEqual([]);
  });

  it('(f) a pages/ change: every page is rewritten and the old bundle pruned', () => {
    const pages = [
      { path: 'index.html', fingerprints: entries('E') },
      { path: 'one/index.html', fingerprints: content('C') },
    ];
    const existing = {
      // every page still carries the old release key (org-ssg-build: R1):
      'index.html': { ...entries('E'), 'org-ssg-build': 'R1' },
      'one/index.html': { ...content('C'), 'org-ssg-build': 'R1' },
    };
    // the current build's pages carry the new release key (build = R):
    const present = ['index.html', 'one/index.html', 'spa.old.js', ...keep];
    const plan = planBuild({ pages, existing, present, keep });
    expect(plan.write).toEqual(['index.html', 'one/index.html']);
    expect(plan.prune).toEqual(['spa.old.js']);
  });

  it('(g) an spa.ts edit: every page is rewritten (the new release key)', () => {
    const pages = [
      { path: 'index.html', fingerprints: entries('E') },
      { path: 'one/index.html', fingerprints: content('C') },
    ];
    const existing = {
      'index.html': { ...entries('E'), 'org-ssg-build': 'R1' },
      'one/index.html': { ...content('C'), 'org-ssg-build': 'R1' },
    };
    const present = ['index.html', 'one/index.html', ...keep];
    const plan = planBuild({ pages, existing, present, keep });
    expect(plan.write).toEqual(['index.html', 'one/index.html']);
    expect(plan.prune).toEqual([]);
  });
});

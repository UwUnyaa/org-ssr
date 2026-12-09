// Turn the SSR bundle (org -> React -> HTML strings) into a static site.
//
// The emit stage is incremental (DESIGN Part 2). Every page is stamped with
// the fingerprints that cover it (the release, render, entries, and content
// keys — see fingerprint.cjs). On each run we read those fingerprints back
// from the existing file at each path: a page that already carries the
// current fingerprints is fresh and is left untouched; a page that is missing
// or stale is regenerated (re-stamped and re-written); and any file left in
// dist-ssr/ that is no longer a current page or a kept build artifact is
// pruned (along with any directories that become empty).
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  rmdirSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { transform as minifyCss } from 'lightningcss';
import {
  contentHash,
  fingerprintEntries,
  fingerprintFiles,
  pageFingerprints,
  planBuild,
  readTags,
  tagLines,
} from './fingerprint.cjs';

const root = new URL('.', import.meta.url);
const distRoot = new URL('dist-ssr/', root);
const rootPath = fileURLToPath(root);
const distPath = fileURLToPath(distRoot);
const { pages, site } = await import('./dist-ssr/entry-ssr.js');

// The one stylesheet, inlined into every page's <style> tag. Minify it
// (lightningcss, a Vite dependency) so the shipped HTML carries the compact
// form while src/index.css stays readable. `targets` points at old browsers so
// the output stays old-compatible: plain rgba() and max-width (not 8-digit hex
// or range media queries), and any nested rules flattened. The page degrades
// gracefully in old browsers instead of relying on new CSS features.
const cssSource = readFileSync(new URL('src/index.css', root), 'utf8');
const cssTargets = { ie: 11, edge: 18, firefox: 52, safari: 10, chrome: 49 };
const css = minifyCss({
  filename: 'src/index.css',
  code: Buffer.from(cssSource),
  minify: true,
  targets: cssTargets,
}).code.toString();

// Escape text that goes into the <title> element and the description attribute.
const escapeHtml = (value) =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

// --- The fingerprint file sets ---------------------------------------------
//
// Two file-set fingerprints (fingerprint.cjs: SHA-256 over the canonical
// `path + "\0" + bytes` serialization, first 16 hex). The release key is the
// shell/SPA identity from DESIGN Part 1 — it covers exactly the files a
// browser holds across SPA navigations (the running script, the inlined
// styles, the shell, the named-page layer, and the toolchain that emits
// them). A change to any of these means a browser still on the old release
// must fully reload. The render key covers the build itself: everything the
// compiler reads when turning source into a page (src/, except the dev-only
// entry, the tests, and the ambient type declarations) plus the build glue.
const RELEASE_FILES = [
  'make-static.mjs',
  'package.json',
  'src/index.css',
  'src/spa.ts',
  'vite.config.ts',
];
// The render set is "everything under src/ except these" plus the glue.
const RENDER_EXCLUDES = [
  (p) => p.endsWith('.test.ts'),
  (p) => p.endsWith('.test.tsx'),
  (p) => p.endsWith('.d.ts'),
  (p) => p === 'src/main.tsx',
];
const RENDER_GLUE = [
  'make-static.mjs',
  'package.json',
  'vite.config.ts',
  'vite.dates.ts',
];

/** Recursively list every file under `rel` (repo-relative, POSIX slashes). */
const listFiles = (rel, out = []) => {
  const abs = join(rootPath, rel);
  if (!existsSync(abs) || !statSync(abs).isDirectory()) {
    return out;
  }
  for (const entry of readdirSync(abs, { withFileTypes: true })) {
    const child = rel === '' ? entry.name : `${rel}/${entry.name}`;
    if (entry.isDirectory()) {
      listFiles(child, out);
    } else {
      out.push(child);
    }
  }
  return out;
};

/** Read the given repo-relative files into {path, bytes}, skipping missing. */
const readFiles = (relPaths) => {
  const files = [];
  for (const path of relPaths) {
    const abs = join(rootPath, path);
    if (!existsSync(abs) || !statSync(abs).isFile()) {
      continue;
    }
    files.push({ path, bytes: readFileSync(abs) });
  }
  return files;
};

const isRenderFile = (path) =>
  !RENDER_EXCLUDES.some((excluded) => excluded(path));
const releaseTag = fingerprintFiles(
  readFiles([...RELEASE_FILES, ...listFiles('pages')]),
);
const renderTag = fingerprintFiles(
  readFiles([...RENDER_GLUE, ...listFiles('src').filter(isRenderFile)]),
);

// --- The entries and content fingerprints ----------------------------------
//
// The entries key covers the identity of the entry set (slug, title,
// description, href) — so an add, remove, or retitle moves it, but an edit to
// an entry's body does not. The content key is per-entry (slug, title,
// description, date, and the org source bytes) — the one input no shared
// fingerprint covers is the body, so it is keyed here. A body edit rewrites
// only that entry; a retitle rewrites it and the index; a touch rewrites it
// and never the index.
const entriesTag = fingerprintEntries(
  site.entries.map((entry) => ({
    slug: entry.slug,
    title: entry.title,
    description: entry.description,
    href: entry.href,
  })),
);
const contentTags = {};
for (const entry of site.entries) {
  const orgPath = join(rootPath, 'org', `${entry.slug}.org`);
  const bytes = existsSync(orgPath) ? readFileSync(orgPath) : Buffer.alloc(0);
  contentTags[entry.slug] = contentHash({
    slug: entry.slug,
    title: entry.title,
    description: entry.description,
    date: entry.date,
    bytes,
  });
}

/** Which fingerprints a page carries, and their values, for this build. */
const fingerprintsFor = (page) => {
  let content = '';
  if (page.kind === 'entry') {
    const slug = page.path.slice(0, -'/index.html'.length);
    content = contentTags[slug] ?? '';
  }
  return pageFingerprints({
    kind: page.kind,
    pageKind: page.pageKind,
    release: releaseTag,
    render: renderTag,
    entries: entriesTag,
    content,
  });
};

// --- The SPA script bundle ---------------------------------------------------
//
// The client build emits a content-hashed bundle (spa.<hash>.js, see
// vite.config.ts). With emptyOutDir retired, a stale bundle from a prior build
// may linger; the one to ship is the freshest (the client build ran last, so
// its bundle has the newest write time). Point the shell's <script> tag at
// that real name — a changed script is a new URL, so old and new never
// collide in caches.
const spaBundles = readdirSync(distPath)
  .filter((name) => /^spa\..+\.js$/.test(name))
  .map((name) => ({ name, mtime: statSync(join(distPath, name)).mtimeMs }))
  .sort((a, b) => b.mtime - a.mtime);
if (spaBundles.length === 0) {
  throw new Error('no spa.<hash>.js bundle found in dist-ssr/');
}
const spaBundle = spaBundles[0].name;
const scriptSrc = `/${spaBundle}`;

// The shared document shell: head (charset, icon, viewport, the fingerprints,
// description, the hashed script, title, inlined CSS) wrapping the given body
// in #page-content. The fingerprint meta lines (the org-ssg-* tags) are
// injected per page — each page carries the tags that cover it.
const shell = (title, description, body, tags) =>
  `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
${tags}
    <meta name="description" content="${escapeHtml(description)}" />
    <script type="module" defer src="${scriptSrc}"></script>
    <title>${escapeHtml(title)}</title>
    <style>
${css}
    </style>
  </head>
  <body>
    <div id="page-content">
${body}
    </div>
  </body>
</html>
`;

// --- The freshness rule (read, compare, skip, regenerate, prune) -----------
//
// Read the fingerprints back from every page already in dist-ssr/, compare to
// the current build's, and plan the writes (missing or stale pages) and the
// prunes (files that are no longer a current page or a kept artifact). A page
// is fresh when it carries every fingerprint the current build expects, with
// the same value — "no tag" is not a value, so a page missing any expected
// tag is always stale.
const listDist = (dirPath, prefix = '', out = []) => {
  if (!existsSync(dirPath) || !statSync(dirPath).isDirectory()) {
    return out;
  }
  for (const entry of readdirSync(dirPath, { withFileTypes: true })) {
    const rel = prefix === '' ? entry.name : `${prefix}/${entry.name}`;
    if (entry.isDirectory()) {
      listDist(join(dirPath, entry.name), rel, out);
    } else {
      out.push(rel);
    }
  }
  return out;
};
const present = listDist(distPath);
const isPage = (file) => file === 'index.html' || file.endsWith('/index.html');
const isSpaBundle = (file) => /^spa\..+\.js$/.test(file);

const existing = {};
for (const file of present) {
  if (isPage(file)) {
    existing[file] = readTags(readFileSync(join(distPath, file), 'utf8'));
  }
}
// Kept artifacts: everything in dist-ssr/ that is neither a page nor an old
// bundle (the favicon, the SSR bundle, any shared chunks), plus the current
// bundle. Anything else is a stale page or a stale bundle and is pruned.
const keep = present
  .filter((file) => !isPage(file) && !isSpaBundle(file))
  .concat([spaBundle]);
const plan = planBuild({
  pages: pages.map((page) => ({
    path: page.path,
    fingerprints: fingerprintsFor(page),
  })),
  existing,
  present,
  keep,
});
const writeSet = new Set(plan.write);

for (const page of pages) {
  if (!writeSet.has(page.path)) {
    console.log(`fresh ${page.path}`);
    continue;
  }
  const fingerprints = fingerprintsFor(page);
  const doc = shell(
    page.title,
    page.description,
    page.html,
    tagLines(fingerprints),
  );
  const outPath = fileURLToPath(new URL(page.path, distRoot));
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, doc);
  console.log(`wrote ${page.path} (${doc.length} chars)`);
}

for (const file of plan.prune) {
  rmSync(join(distPath, file));
  console.log(`pruned ${file}`);
}

// Drop any directory that the prunes left empty (bottom-up), leaving dist-ssr/.
const removeEmptyDirs = (dirPath, prefix = '') => {
  if (!existsSync(dirPath)) {
    return;
  }
  for (const name of readdirSync(dirPath)) {
    const child = join(dirPath, name);
    if (statSync(child).isDirectory()) {
      const rel = prefix === '' ? name : `${prefix}/${name}`;
      removeEmptyDirs(child, rel);
      if (existsSync(child) && readdirSync(child).length === 0) {
        rmdirSync(child);
        console.log(`removed empty directory ${rel}/`);
      }
    }
  }
};
removeEmptyDirs(distPath);

console.log(
  `\ndone: ${pages.length} page(s) in dist-ssr/ (${plan.write.length} written, ${plan.prune.length} pruned)`,
);

// Turn the SSR bundle (org -> React -> HTML strings) into a static site.
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { createHash } from 'node:crypto';

const root = new URL('.', import.meta.url);
const distRoot = new URL('dist-ssr/', root);
const rootPath = fileURLToPath(root);
const { pages } = await import('./dist-ssr/entry-ssr.js');

const css = readFileSync(new URL('src/index.css', root), 'utf8');

// Escape text that goes into the <title> element and the description attribute.
const escapeHtml = (value) =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

// --- Release fingerprint (the shell/SPA key) --------------------------------
//
// A deterministic identity for the release: SHA-256 over a canonical
// serialization of exactly the files that make it up, reported as its first
// 16 hex characters. It is stamped into every page's head (the
// org-ssg-build meta) and compared by the SPA (src/spa.ts) to decide whether
// a fetched page is from the same release — a mismatch forces a full load.
//
// It covers everything the browser holds across SPA navigations — the running
// script (src/spa.ts), the inlined styles (src/index.css), and the shell
// (this file) — plus the named pages layer (everything under pages/, which
// defines the site's navigation and page set) and the toolchain that emits
// them (vite.config.ts, package.json). It is the only key that can force a
// full load: a change to any of these files means a browser still on the old
// release must fully reload to pick up the new one.
//
// Rule: any file whose change can change what a page emits must be in the set.
// A file missing from it is a bug — its change would go unnoticed.
const RELEASE_FILES = [
  'make-static.mjs',
  'package.json',
  'src/index.css',
  'src/spa.ts',
  'vite.config.ts',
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

/** SHA-256 over the canonical `path \0 bytes` serialization, first 16 hex. */
const fingerprint = (files) => {
  const digest = createHash('sha256');
  for (const path of [...files].sort()) {
    const abs = join(rootPath, path);
    if (!existsSync(abs) || !statSync(abs).isFile()) {
      continue;
    }
    digest.update(Buffer.from(path, 'utf8'));
    digest.update(Buffer.from([0])); // the "\0" between path and bytes
    digest.update(readFileSync(abs));
  }
  return digest.digest('hex').slice(0, 16);
};

const buildTag = fingerprint([...RELEASE_FILES, ...listFiles('pages')]);

// --- The SPA script bundle ---------------------------------------------------
//
// The client build emits a content-hashed bundle (spa.<hash>.js, see
// vite.config.ts). Point the shell's <script> tag at the real emitted name —
// a changed script is a new URL, so old and new never collide in caches.
const distPath = fileURLToPath(distRoot);
const spaBundle = readdirSync(distPath).find((name) =>
  /^spa\..+\.js$/.test(name),
);
if (spaBundle === undefined) {
  throw new Error('no spa.<hash>.js bundle found in dist-ssr/');
}
const scriptSrc = `/${spaBundle}`;

// The shared document shell: head (charset, icon, viewport, the release
// tag, description, the hashed script, title, inlined CSS) wrapping the given
// body in #page-content. The single site spans the whole origin, so there is
// no per-site spa-root boundary to declare.
const shell = (title, description, body) =>
  `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="org-ssg-build" content="${buildTag}" />
    <meta name="description" content="${escapeHtml(description)}" />
    <script type="module" src="${scriptSrc}"></script>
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

// TODO(temporary): the build regenerates EVERYTHING on every run. Vite empties
// dist-ssr/ first (emptyOutDir: true) and the loop below re-renders and
// rewrites every page regardless of whether its source changed — there is no
// change detection or incremental caching yet. This "always rebuild from
// scratch" behaviour is a deliberate stopgap; replace it with an up-to-date
// check (e.g. source hashing or mtime comparison) before it matters at scale.
for (const page of pages) {
  const doc = shell(page.title, page.description, page.html);
  const outPath = fileURLToPath(new URL(page.path, distRoot));
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, doc);
  console.log(`wrote ${page.path} (${doc.length} chars)`);
}

console.log(`\ndone: ${pages.length} page(s) in dist-ssr/`);

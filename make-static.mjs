// Turn the SSR bundle (org -> React -> HTML strings) into a static site.
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const root = new URL('.', import.meta.url);
const distRoot = new URL('dist-ssr/', root);
const { pages } = await import('./dist-ssr/entry-ssr.js');

const css = readFileSync(new URL('src/index.css', root), 'utf8');

// Escape text that goes into the <title> element and the description attribute.
function escapeHtml(value) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function renderDoc(page) {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="description" content="${escapeHtml(page.description)}" />
    <title>${escapeHtml(page.title)}</title>
    <style>
${css}
    </style>
  </head>
  <body>
    <div id="root">
${page.html}
    </div>
  </body>
</html>
`;
}

if (pages.length === 0) {
  console.warn('no pages written: no sites found under sites/');
  process.exit(0);
}

// TODO(temporary): the build regenerates EVERYTHING on every run. Vite empties
// dist-ssr/ first (emptyOutDir: true) and the loop below re-renders and
// rewrites every page regardless of whether its source changed — there is no
// change detection or incremental caching yet. This "always rebuild from
// scratch" behaviour is a deliberate stopgap; replace it with an up-to-date
// check (e.g. source hashing or mtime comparison) before it matters at scale.
for (const page of pages) {
  const doc = renderDoc(page);
  const outPath = fileURLToPath(new URL(page.path, distRoot));
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, doc);
  console.log(`wrote ${page.path} (${doc.length} chars)`);
}

console.log(`\ndone: ${pages.length} page(s) in dist-ssr/`);

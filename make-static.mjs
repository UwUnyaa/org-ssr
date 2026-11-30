// Turn the SSR bundle (org -> React -> HTML strings) into a static site.
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const root = new URL('.', import.meta.url);
const distRoot = new URL('dist-ssr/', root);
const { pages, siteList } = await import('./dist-ssr/entry-ssr.js');

const css = readFileSync(new URL('src/index.css', root), 'utf8');

// Escape text that goes into the <title> element and the description attribute.
const escapeHtml = (value) =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

// The SPA boundary for a page: the site it belongs to, from the first path
// segment (pages live at "<site>/.../index.html").
const siteRoot = (page) => `/${page.path.split('/')[0]}`;

// The shared document shell: head (charset, icon, viewport, description,
// title, inlined CSS) wrapping the given body in #page-content. Extra
// head elements (e.g. spa-root, scripts) go in extraHead.
const shell = (title, description, body, extraHead = '') =>
  `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="description" content="${escapeHtml(description)}" />
${extraHead}    <title>${escapeHtml(title)}</title>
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

const renderDoc = (page) =>
  shell(
    page.title,
    page.description,
    page.html,
    `    <meta name="spa-root" content="${siteRoot(page)}" />\n    <script type="module" src="/spa.js"></script>\n`,
  );

// Root index at "/": not part of any one site, it just points to the site.
// With a single site it redirects there; with several it lists them. No
// script is loaded: crossing a site boundary is always a plain page load.
const siteHref = (site) => `/${site.basePath}index.html`;

const renderRootIndex = (sites) => {
  if (sites.length === 1) {
    const href = siteHref(sites[0]);
    const name = escapeHtml(sites[0].name);
    return shell(
      'org-ssg',
      `org-ssg — redirecting to the ${sites[0].name} site.`,
      `<main class="page__main"><h1>Redirecting to ${name}…</h1><p>If you are not redirected automatically, <a href="${href}">open the ${name} site</a>.</p></main>`,
      `    <meta http-equiv="refresh" content="0; url=${href}" />\n`,
    );
  }
  const items = sites
    .map(
      (s) =>
        `<li class="index__item"><a class="index__link" href="${siteHref(s)}"><span class="index__link-title">${escapeHtml(s.name)}</span></a></li>`,
    )
    .join('');
  return shell(
    'org-ssg',
    'The sites built by this org-ssg project.',
    `<main class="page__main"><section class="index"><h1 class="index__title">Sites</h1><p class="index__subtitle">${sites.length} sites.</p><ul class="index__list">${items}</ul></section></main><footer class="site-footer"><div class="site-footer__inner"><span class="site-footer__text">built with org-ssg</span></div></footer>`,
  );
};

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

// The root index at "/" (redirects to the only site, or lists the sites).
const rootDoc = renderRootIndex(siteList);
writeFileSync(fileURLToPath(new URL('index.html', distRoot)), rootDoc);
console.log(`wrote index.html (${rootDoc.length} chars)`);

console.log(`\ndone: ${pages.length} page(s) + root index in dist-ssr/`);

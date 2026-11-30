// Turn the SSR bundle (org -> React -> HTML string) into a static HTML file.
import { readFileSync, writeFileSync } from 'node:fs';

const root = new URL('.', import.meta.url);
const { html } = await import('./dist-ssr/entry-ssr.js');

const css = readFileSync(new URL('src/index.css', root), 'utf8');
const template = readFileSync(new URL('index.html', root), 'utf8');

// Keep the static document in sync with the dev entry (index.html).
const title = /<title>([\s\S]*?)<\/title>/.exec(template)?.[1] ?? 'org-ssg';
const description =
  /name="description"\s+content="([^"]*)"/.exec(template)?.[1] ?? '';

const doc = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="description" content="${description}" />
    <title>${title}</title>
    <style>
${css}
    </style>
  </head>
  <body>
    <div id="root">
${html}
    </div>
  </body>
</html>
`;

writeFileSync(new URL('dist-ssr/index.html', root), doc);
console.log(`wrote dist-ssr/index.html (${doc.length} chars)`);

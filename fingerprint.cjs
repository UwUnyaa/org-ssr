'use strict';
// Pure, input-only build fingerprints and the freshness rule (DESIGN Part 2).
// Node-side (node:crypto for SHA-256) but free of side effects: every function
// is "inputs in, fingerprint out", so it is unit-testable (see
// src/build-fingerprint.test.ts) and shared with the emit stage
// (make-static.mjs) — the emit stage reads the files and calls these.

const { createHash } = require('node:crypto');

/** A string or Buffer to its byte form (a Buffer is already bytes). */
const toBytes = (value) =>
  Buffer.isBuffer(value) ? value : Buffer.from(String(value), 'utf8');

/** SHA-256 over the given parts (in order), reported as its first 16 hex. */
const hash16 = (parts) => {
  const digest = createHash('sha256');
  for (const part of parts) {
    digest.update(toBytes(part));
  }
  return digest.digest('hex').slice(0, 16);
};

/**
 * A locale-independent code-unit ordering (Array.prototype.sort's default
 * collation). localeCompare is locale/ICU-sensitive and could differ between
 * machines; a fingerprint must be identical on any of them.
 */
const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/**
 * The file-set fingerprints (the release and render keys): SHA-256 over the
 * canonical serialization `path + "\0" + bytes` of the files, in sorted path
 * order. The same inputs give the same fingerprint on any machine, and
 * reordering the files does not change it.
 */
const fingerprintFiles = (files) => {
  const parts = [];
  const sorted = [...files].sort((a, b) => cmp(a.path, b.path));
  for (const { path, bytes } of sorted) {
    parts.push(toBytes(path), Buffer.from([0]), toBytes(bytes));
  }
  return hash16(parts);
};

/**
 * The entries fingerprint: SHA-256 over a canonical serialization of every
 * entry's (slug, title, description, href), in slug order. It deliberately
 * excludes the body and the date: an entry content edit must not regenerate
 * the index, while an add, remove, or retitle must.
 */
const fingerprintEntries = (entries) => {
  const canonical = [...entries]
    .sort((a, b) => cmp(a.slug, b.slug))
    .map((e) => ({
      description: e.description,
      href: e.href,
      slug: e.slug,
      title: e.title,
    }));
  return hash16([JSON.stringify(canonical)]);
};

/**
 * The per-entry content hash: SHA-256 over the entry's own record — slug,
 * title, description, date (the date kicker), and the org source bytes. The
 * body is the one input no shared fingerprint covers, so it is keyed here; a
 * retitle or a touch (date-only) rewrites the entry's page, never the index.
 */
const dateOrNull = (date) =>
  date === null || date === undefined ? null : date;

const contentHash = ({ slug, title, description, date, bytes }) => {
  const record = { date: dateOrNull(date), description, slug, title };
  const parts = [JSON.stringify(record), Buffer.from([0]), toBytes(bytes)];
  return hash16(parts);
};

// The meta tag name for each fingerprint, and their fixed order in the head.
const META = {
  release: 'org-ssg-build',
  render: 'org-ssg-render',
  entries: 'org-ssg-entries',
  content: 'org-ssg-content',
};
const TAG_ORDER = [META.release, META.render, META.entries, META.content];

/**
 * Which fingerprints a page carries (DESIGN Part 2, "The fingerprints each
 * page carries"). The release and render keys are on every page. The entries
 * key is on the index and on React named pages (org pages are inert and
 * cannot render the listing). The content hash is on entry pages only.
 */
const pageFingerprints = ({
  kind,
  pageKind,
  release,
  render,
  entries,
  content,
}) => {
  if (kind === 'index') {
    return {
      [META.release]: release,
      [META.render]: render,
      [META.entries]: entries,
    };
  }
  if (kind === 'entry') {
    return {
      [META.release]: release,
      [META.render]: render,
      [META.content]: content,
    };
  }
  if (kind === 'page') {
    if (pageKind === 'react') {
      return {
        [META.release]: release,
        [META.render]: render,
        [META.entries]: entries,
      };
    }
    return { [META.release]: release, [META.render]: render };
  }
  throw new Error(`unknown page kind: ${kind}`);
};

/**
 * The freshness rule: a page is fresh when it carries every fingerprint the
 * current build expects, with the same value. A missing file (null) or a
 * file missing any of the expected tags is stale — "no tag" is not a value,
 * so a page that should carry a tag but does not is always stale.
 */
const isFresh = (expected, actual) => {
  if (actual === null || actual === undefined) {
    return false;
  }
  return Object.keys(expected).every((name) => actual[name] === expected[name]);
};

/** Read back the org-ssg-* meta tags stamped in a page's head. */
const readTags = (html) => {
  const tags = {};
  const pattern = /<meta\s+name="(org-ssg-[^"]+)"\s+content="([^"]*)"/g;
  for (const match of html.matchAll(pattern)) {
    tags[match[1]] = match[2];
  }
  return tags;
};

/** Render the org-ssg-* meta tag lines for a page's head, in TAG_ORDER. */
const tagLines = (fingerprints) =>
  TAG_ORDER.filter((name) => fingerprints[name] !== undefined)
    .map(
      (name) => `    <meta name="${name}" content="${fingerprints[name]}" />`,
    )
    .join('\n');

/**
 * The emit-stage plan (pure): which pages to (re)write and which files to
 * prune. A page is written when it is missing or not fresh; a file is pruned
 * when it is present in dist-ssr/ but neither a current page nor a kept file
 * (the current spa.*.js bundle, favicon.svg, and the SSR bundle).
 */
const planBuild = ({ pages, existing, present, keep }) => {
  const write = pages
    .filter((page) => !isFresh(page.fingerprints, existing[page.path]))
    .map((page) => page.path);
  const wanted = new Set([...pages.map((page) => page.path), ...keep]);
  const prune = [...new Set(present)].filter((file) => !wanted.has(file));
  return { write, prune };
};

module.exports = {
  META,
  TAG_ORDER,
  hash16,
  fingerprintFiles,
  fingerprintEntries,
  contentHash,
  pageFingerprints,
  isFresh,
  readTags,
  tagLines,
  planBuild,
};

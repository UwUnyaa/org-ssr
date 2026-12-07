Guidance for coding agents working in this repository. Read the [README.org](./README.org)
for the full project story; this file is the quick operational reference.

## Project overview

`org-ssg` is a minimal multi-page static site starter. You write content in
org-mode files; a build step compiles each file to React (via orga), renders it
to an HTML string, and emits a plain static site that can be hosted anywhere.
There is no server and no client-side React — the only JavaScript shipped is a
small SPA layer.

React here is a _templating_ language, not an app framework: components are
rendered to static HTML on the server (at build time) and never execute in the
browser. Do not add client-side interactivity (state, effects, event handlers)
as a feature — any such code is stripped to dead HTML once the page is served.

It is also an experiment in driving the whole toolchain and content with a
local (non-cloud) AI coding agent.

Main components and how they relate:

- **Content** — `org/`: every `.org` file is an _entry_ (its own page).
  `org/kitchen-sink.org` is a style/feature reference for what the pipeline
  renders.
- **Pages** — `pages/`: named pages routed separately from the entries,
  under `/pages/`. Each file is either an org document (compiled by orga) or
  a React component. `src/pages.ts` discovers them and exposes them as
  `site.pages` (name + link) for navigation (e.g. the header).
- **Site model** — `src/site.ts`: discovers entries in `org/`, pulls
  `Title`/`Description` from the org front matter, dates them from the file
  write time (mtime), and sorts them newest first.
- **Rendering** — `src/entry-ssr.tsx` (SSR: builds the index + every entry as
  HTML), `src/main.tsx` (dev: renders one page with HMR), and
  `src/org-components.tsx` (the shared orga component map used by both).
- **SPA layer** — `src/spa.ts`: a framework-free script, shipped as the
  content-hashed `spa.<hash>.js`, that turns the static pages into an SPA
  (swaps `#page-content` on same-site link clicks; falls back to a full page
  load when the fetch fails or the page is from a different release — the
  `org-ssg-build` meta tag). The site still works fully with JavaScript
  disabled.
- **Build glue** — `vite.config.ts` (Vite + orga + dates plugin),
  `vite.dates.ts` (exposes entry mtimes as a virtual module),
  `fingerprint.cjs` (the build fingerprints and the freshness rule — pure,
  unit-tested, typed by `fingerprint.d.cts`), and `make-static.mjs` (the
  incremental emit stage: stamps each page with its fingerprints as meta
  tags, skips fresh pages, regenerates stale or missing ones, and prunes
  stale pages and old bundles from `dist-ssr/`).
- **Layout** — `src/components/`: `Header`, `Footer`, `Page`, `IndexPage`.

Data flow: `.org` file → orga (React component) → `renderToString` → HTML string
→ `make-static.mjs` (shell + minified CSS + fingerprint meta tags; only the
stale or missing pages are written, and stale pages and old bundles are
pruned) → `dist-ssr/<slug>/index.html` (entries) or
`dist-ssr/pages/<slug>/index.html` (pages; React components skip orga).
The client script is built separately: `spa.ts` → `dist-ssr/spa.<hash>.js`,
the name the shell's `<script>` tag points at.

## Commands

Package manager is **npm** (see `package-lock.json`). All commands run from the
repository root.

```sh
npm install              # install dependencies
npm run dev              # Vite dev server with HMR (renders one page)
npm run build            # type-check, render SSR, emit/update dist-ssr/ (incremental)
npm run clean            # remove dist-ssr/ (a from-scratch build is clean, then build)
npm run preview          # serve the production build locally
```

`npm run build` expands to: `tsc -b` (type-check all project references) →
`vite build` (client bundle: `spa.ts` → `spa.<hash>.js`) →
`vite build --ssr src/entry-ssr.tsx` (SSR bundle → `entry-ssr.js`) →
`node make-static.mjs` (write the stale or missing pages, prune the stale).
The build never wipes `dist-ssr/` (`emptyOutDir: false` in `vite.config.ts`),
so a from-scratch build is `npm run clean && npm run build`.

Validation / tooling:

```sh
npm run lint             # ESLint over the project
npm run lint:fix         # ESLint with --fix
npm run format           # Prettier: write formatted files
npm run format:check     # Prettier: report only, no writes
npx tsc -b               # type-check only (the first step of `build`)
```

Tests (Jest + jsdom + Testing Library):

```sh
npm test                 # run the full suite once
npm run test:watch       # watch mode
npm run test:coverage    # run tests and write coverage/ (report at coverage/lcov-report/index.html)
```

**Run a focused test** (one file or one test):

```sh
npx jest src/site.test.ts                 # a single test file
npx jest src/spa.test.ts -t "fallback"    # tests whose name matches "fallback"
```

**Validate a focused change** before considering it done — the steps that must
all run:

```sh
npm run format && npm run lint && npx jest <path/to/your.test.ts> && npm run build
```

Use `npm run format` (Prettier `--write`) rather than `format:check`: it both
validates and fixes style in a single pass, so a separate formatting check is
redundant.

`npm run build` is the strongest gate: it type-checks and actually renders the
site, so it catches changes that compile but break a page.

## Technology stack

- **Language/runtime:** TypeScript (~5.9, project references via `tsconfig.json`),
  compiled with `tsc -b`. Node runs the toolchain; `package.json` sets no
  `engines` pin, and the dev environment used Node v26.
- **Build:** Vite 8 — dev server, client bundle (`spa.<hash>.js`), and SSR
  build; plus the Node-side incremental emit stage (`make-static.mjs` +
  `fingerprint.cjs`) and `lightningcss` for minifying the inlined CSS.
- **UI:** React 19 + React DOM 19, used as a server-side templating engine
  (rendered to static HTML at build time — no client-side React). JSX uses the
  automatic runtime (`"jsx": "react-jsx"`); there is no `import React`. Code
  blocks are syntax-highlighted at render time with `highlight.js`.
- **Content:** org-mode, compiled to React by orga (`@orgajs/rollup`).
- **Linting:** ESLint 10 (flat config, `eslint.config.js`) with
  `typescript-eslint`, `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh`,
  and `eslint-config-prettier`.
- **Formatting:** Prettier (`.prettierrc.json`).
- **Testing:** Jest 30 in a jsdom environment, with Babel transforms and
  Testing Library (`@testing-library/react`, `@testing-library/jest-dom`).
- **Package manager:** npm.
- **Monorepo / containers / services:** none. This is a single npm package with
  no CI configuration, no Docker, and no external services required.
- Note: `package.json` pins `overrides` for `glob` and `minimatch`; treat these
  as load-bearing and do not remove them casually.

## Project structure

```
.
├── index.html             # dev-server entry HTML (dev only)
├── package.json           # scripts, deps, overrides
├── package-lock.json      # npm lockfile (generated — do not edit by hand)
├── vite.config.ts         # Vite + orga + dates plugin; client entry src/spa.ts → spa.<hash>.js, emptyOutDir off
├── vite.dates.ts          # Vite plugin: entry mtimes → virtual module
├── fingerprint.cjs        # build fingerprints + freshness rule (pure, Node-side; see fingerprint.d.cts)
├── fingerprint.d.cts      # ambient types for fingerprint.cjs
├── make-static.mjs        # incremental emit: stamp fingerprints, write stale/missing pages, prune stale files
├── jest.config.js         # Jest: Babel transform, stubs, coverage config
├── eslint.config.js       # ESLint flat config
├── .prettierrc.json       # Prettier options
├── org/                   # CONTENT: one .org file per entry (kitchen-sink.org = reference)
├── pages/                 # PAGES: one page per file (.org or .tsx/.jsx), routed under /pages/
│   └── colophon.org       # a page (org document)
├── public/favicon.svg     # copied as-is into dist-ssr/
├── src/
│   ├── site.ts            # entry discovery, front-matter, dates, ordering
│   ├── pages.ts           # page discovery (pages/), exposes site.pages
│   ├── entry-ssr.tsx      # SSR entry: index + every entry as HTML
│   ├── main.tsx           # dev entry (HMR, one page)
│   ├── spa.ts             # the SPA layer, shipped as spa.<hash>.js
│   ├── org-components.tsx # orga component map shared by dev + SSR (highlight.js for code blocks)
│   ├── virtual.d.ts       # ambient type for the dates virtual module
│   ├── org.d.ts           # ambient type for *.org imports
│   ├── test-glob.d.ts     # ambient type for the import.meta.glob test bridge
│   ├── jest-dom.d.ts      # Testing Library jest-dom matchers for TS
│   ├── index.css          # base styles, theme vars, layout + index styles
│   ├── components/        # Header, Footer, Page, IndexPage (one per file)
│   └── *.test.{ts,tsx}    # unit tests, colocated with the code
├── test/                  # Jest setup: import.meta.glob bridge, stubs, mocks
│   ├── jest.setup-env.cjs # defines __importMetaGlob__ default
│   ├── jest.setup-dom.cjs # Testing Library / jest-dom setup
│   ├── import-meta-glob.cjs # Babel plugin: rewrites import.meta.glob(...)
│   └── mocks/             # stubs for virtual: modules and *.org files
├── dist-ssr/              # GENERATED build output — do not edit
└── coverage/              # GENERATED coverage report — do not edit
```

Where changes go:

- **Add/edit a page** → add or edit a `.org` file in `org/`. No code changes needed.
- **Add/edit a named page** → add or edit a `.org`, `.tsx`, or `.jsx` file
  under `pages/` (routed at `/pages/<slug>/`; name from org front matter or
  a named `title` export). No code changes needed.
- **Change how a page renders** (layout, header/footer, index) → `src/components/`
  and `src/entry-ssr.tsx`.
- **Change entry discovery, dates, ordering, or the `Entry`/`Site` shape** →
  `src/site.ts` (and its tests in `src/site.test.ts`).
- **Change the SPA behavior** → `src/spa.ts` (and `src/spa.test.ts`,
  `src/spa-no-container.test.ts`).
- **Change org-mode output styling** (e.g. `h1` → `org-h1`) →
  `src/org-components.tsx` and `src/index.css`.
- **Change the build pipeline** → `vite.config.ts`, `vite.dates.ts`,
  `fingerprint.cjs`, `make-static.mjs`.
- **Add a test** → colocate it as `src/<name>.test.ts(x)`; add any needed Jest
  stubs in `test/`.

## Development conventions

These are the conventions worth knowing that are not purely cosmetic. Most
stylistic rules (semicolons, single quotes, trailing commas, 80-col, 2-space
indent, 1tbs braces) are already enforced by Prettier and ESLint — run
`npm run format` and `npm run lint:fix` rather than hand-tuning style.

- **Arrow functions in a `const` only.** Do not use function declarations or
  named function expressions — ESLint forbids both. Always
  `const fn = (a) => { ... }`.
- **Type-only imports use `import type`.** `verbatimModuleSyntax` is on, so a
  type imported alongside a value must be separated.
- **Relative imports include the explicit file extension** (`.ts` / `.tsx`),
  enabled by `allowImportingTsExtensions`.
- **One component per file** in `src/components/`. Each component file exports
  a `Props` interface, a named component, and a matching default export.
- **JSDoc on exported symbols** is the house style (see `src/site.ts`,
  `src/components/Page.tsx`).

Realistic example of the preferred component shape (mirrors `src/components/Header.tsx`):

```tsx
import type { Site } from '../site.ts';

export interface BoxProps {
  site: Site;
  /** Relative link back to the site index. */
  indexHref: string;
}

export const Box = ({ site, indexHref }: BoxProps) => (
  <a className="box" href={indexHref}>
    {site.name}
  </a>
);

export default Box;
```

## Testing and validation

- **Layout:** unit tests live next to the code they cover, as `*.test.ts` /
  `*.test.tsx` under `src/`. Jest runs them in a jsdom environment with
  Testing Library.
- **Two kinds of test:** DOM/component tests (`Header.test.tsx`,
  `Page.test.tsx`, `org-components.test.tsx`) and behavior tests for the SPA
  (`spa.test.ts`, `spa-no-container.test.ts`), plus pure-logic tests
  (`site.test.ts`, `pages.test.tsx`, `build-fingerprint.test.ts`).
- **Running:**
  - Full suite: `npm test`.
  - Focused: `npx jest src/site.test.ts`, or add `-t "name"` to filter by test.
  - Coverage: `npm run test:coverage` (writes `coverage/`).
- **The Vite bridge matters.** Jest runs in Node's CJS mode, so it cannot use
  Vite's `import.meta.glob`, `virtual:*` modules, or `*.org` imports.
  `test/import-meta-glob.cjs` rewrites `import.meta.glob(...)` to the
  `__importMetaGlob__` global; `test/jest.setup-env.cjs` gives it a default
  (empty map); `test/mocks/*` stand in for the virtual and `.org` modules.
  To make a glob "find" something in a test, override the global **before**
  importing the module under test:

  ```ts
  globalThis.__importMetaGlob__ = () => ({ '../org/hello.org': SomeStub });
  const { site } = await import('./site.ts');
  ```

- **Before work is complete, run:** `npm run format`, `npm run lint`,
  `npm test` (all suites green), and `npm run build`. All passing is the
  definition of "done."
- **When behavior changes, update the colocated test.** If you add a feature or
  change output, extend the matching `*.test.ts(x)` rather than relying on the
  build alone.
- **Do not weaken validation.** Never skip, delete, or loosen an unrelated
  failing test to make the suite pass — fix the cause, or surface the failure.

## Git and change workflow

- **Commit messages** are short, imperative, sentence-case, with no type prefix.
  The existing history reads like: `Add a kitchen sink test`, `Set up unit
tests`, `Resolve audit issues`. Match that tone.
- **Branches:** the working branch here is `main` (a `master` also exists, and
  `origin/master` is the remote). There is no documented branch-protection or
  PR convention and no CI, so do not assume a required PR flow.
- **Typical change scope:** most edits are a single `.org` file (content) or a
  single `src/` module plus its colocated test. Keep changes minimal and
  focused; do not refactor adjacent code in the same change unless asked.
- **Regenerate, don't hand-edit:**
  - `dist-ssr/` — produced by `npm run build`.
  - `coverage/` — produced by `npm run test:coverage`.
  - `package-lock.json` — updated by `npm install`, never edited by hand.
- **Do not commit or push automatically.** Make the changes, run the validation
  above, and leave committing/pushing to the human.

## Boundaries

**Always**

- Run `npm run format`, `npm run lint`, `npm test`, and `npm run build`
  before considering a change complete.
- Keep tests colocated with the code they cover, and update them when behavior
  changes.
- Use npm for all dependency operations; use arrow functions and `import type`
  per the lint config.
- Regenerate generated artifacts (`dist-ssr/`, `coverage/`) via their build
  commands rather than editing them.

**Ask first**

- Adding or upgrading any dependency (this touches `package-lock.json` and the
  `overrides` block).
- Changing the build pipeline (`vite.config.ts`, `vite.dates.ts`,
  `fingerprint.cjs`, `make-static.mjs`) or the Jest/Vite bridge in `test/`.
- Changing the content model or public shape (`Entry`/`Site` in `src/site.ts`,
  front-matter fields, the generated HTML shell).
- Changing SPA behavior in `src/spa.ts` (it is the shipped client script).
- Any major refactor, or any change to production-facing configuration.

**Never**

- Commit or expose secrets, or add real credentials to fixtures or content.
- Edit generated or vendored files by hand: `dist-ssr/`, `coverage/`,
  `node_modules/`, `package-lock.json`.
- Bypass or weaken validation (skipping lint, formatting, or tests) to make
  checks pass.
- Skip, delete, or loosen unrelated failing tests to force a green suite.
- Modify files unrelated to the change you were asked to make.

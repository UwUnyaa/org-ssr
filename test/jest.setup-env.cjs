'use strict';

/**
 * Default implementation of the `__importMetaGlob__` global (see
 * test/import-meta-glob.cjs). It stands in for Vite's `import.meta.glob`
 * and returns an empty module map by default, which is correct for modules
 * that use the glob only to discover .org entries (e.g. src/site.ts).
 *
 * A test that needs the glob to find something can override it before the
 * module under test is first imported:
 *
 *   globalThis.__importMetaGlob__ = (path, options) => ({
 *     '../org/hello.org': SomeStubComponent,
 *   });
 */
globalThis.__importMetaGlob__ = () => ({});

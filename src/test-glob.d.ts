/**
 * Ambient declaration of the import.meta.glob test bridge (see
 * test/import-meta-glob.cjs and test/jest.setup-env.cjs): in tests, every
 * `import.meta.glob(...)` call is rewritten to a plain global call, which a
 * test may override (before importing the module under test) to control
 * what a glob "finds".
 */
interface globalThis {
  /**
   * Test bridge standing in for Vite's `import.meta.glob`. Tests override
   * it to control what a glob "finds" (see src/pages.test.tsx).
   */
  __importMetaGlob__: (
    pattern: string,
    options?: { query?: string; import?: string; eager?: boolean },
  ) => Record<string, unknown>;
}

import { fileURLToPath } from 'node:url';

const local = (relative) => fileURLToPath(new URL(relative, import.meta.url));

/**
 * Jest runs tests in a Node (CJS) environment, so the Vite-specific APIs
 * the code uses in src/ are bridged here:
 *
 * - `import.meta.glob(...)` is rewritten to the `__importMetaGlob__`
 *   global by test/import-meta-glob.cjs (jest has no `import.meta` in CJS
 *   mode, and Vite's `glob` API does not exist outside of Vite).
 *   test/jest.setup-env.cjs defines that global; tests may override it to
 *   control what a glob "finds".
 * - `virtual:*` modules (provided by Vite plugins) and .org files
 *   (compiled by orga at build time) are mapped to plain stubs.
 *
 * @type {import('jest').Config}
 */
export default {
  testEnvironment: 'jsdom',
  testMatch: ['**/src/**/*.{test,spec}.{ts,tsx}'],
  transform: {
    '^.+\\.[jt]sx?$': [
      'babel-jest',
      {
        presets: [
          ['@babel/preset-env', { targets: { node: 'current' } }],
          ['@babel/preset-react', { runtime: 'automatic' }],
          ['@babel/preset-typescript', { allExtensions: true, isTSX: true }],
        ],
        plugins: [local('./test/import-meta-glob.cjs')],
      },
    ],
  },
  moduleNameMapper: {
    '^virtual:org-ssg-entry-dates$': local('./test/mocks/entry-dates.cjs'),
    '\\.org$': local('./test/mocks/org-page.cjs'),
    '\\.css$': 'identity-obj-proxy',
  },
  setupFiles: [local('./test/jest.setup-env.cjs')],
  setupFilesAfterEnv: [local('./test/jest.setup-dom.cjs')],
  collectCoverageFrom: [
    'src/**/*.{ts,tsx}',
    '!src/**.d.ts',
    '!src/**/*.test.{ts,tsx}',
    '!src/**/__tests__/**',
  ],
  coverageDirectory: 'coverage',
  coverageReporters: ['text', 'lcov', 'html'],
};

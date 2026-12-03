'use strict';

/**
 * Babel plugin (see jest.config.js): rewrites every `import.meta.glob(...)`
 * call into `__importMetaGlob__(...)`, a plain global call that jest's
 * CJS runtime can execute. test/jest.setup-env.cjs defines the global with
 * a default implementation; individual tests may override it to control
 * what a glob "finds" (see the sample tests).
 *
 * Without this, `import.meta` is a syntax error in jest's CJS mode, so any
 * module that uses Vite's glob API (src/site.ts) could not be imported.
 */
module.exports = ({ types: t }) => ({
  name: 'import-meta-glob',
  visitor: {
    MemberExpression: (path) => {
      const { node } = path;
      if (
        node.object.type === 'MetaProperty' &&
        node.object.meta.name === 'import' &&
        node.property.type === 'Identifier' &&
        node.property.name === 'glob'
      ) {
        path.replaceWith(t.identifier('__importMetaGlob__'));
      }
    },
  },
});

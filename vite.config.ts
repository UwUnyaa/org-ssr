import orga from '@orgajs/rollup';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { entryDates } from './vite.dates.ts';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), orga(), entryDates()],
  build: {
    outDir: 'dist-ssr',
    // TODO(temporary): emptyOutDir forces a from-scratch rebuild of the whole
    // output on every run (see the matching note in make-static.mjs). Replace
    // with an incremental/cached build once change detection is in place.
    emptyOutDir: true,
    rollupOptions: {
      // The client build bundles the one script the generated pages load.
      // (The Node-side entry-ssr bundle is built separately with
      // `vite build --ssr src/entry-ssr.tsx`; see the build script.)
      input: 'src/spa.ts',
      output: {
        entryFileNames: '[name].js',
      },
    },
  },
});

import orga from '@orgajs/rollup';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), orga()],
  build: {
    ssr: 'src/entry-ssr.tsx',
    outDir: 'dist-ssr',
    // TODO(temporary): emptyOutDir forces a from-scratch rebuild of the whole
    // output on every run (see the matching note in make-static.mjs). Replace
    // with an incremental/cached build once change detection is in place.
    emptyOutDir: true,
  },
});

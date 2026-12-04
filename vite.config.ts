import orga from '@orgajs/rollup';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { entryDates } from './vite.dates.ts';

// https://vite.dev/config/
export default defineConfig(({ isSsrBuild }) => ({
  plugins: [react(), orga(), entryDates()],
  build: {
    outDir: 'dist-ssr',
    // The emit stage (make-static.mjs) is incremental: it prunes stale pages
    // and bundles itself (see fingerprint.cjs), so the build must not wipe the
    // output directory. A from-scratch build is `npm run clean` then `build`.
    emptyOutDir: false,
    rollupOptions: {
      // The client build bundles the one script the generated pages load.
      // (The Node-side entry-ssr bundle is built separately with
      // `vite build --ssr src/entry-ssr.tsx`; its CLI entry wins over this
      // input, so it still emits entry-ssr.js.)
      input: 'src/spa.ts',
      output: {
        // Client bundle only: a content hash in the name (spa.<hash>.js), so
        // a changed script is a new URL and old/new never collide in caches.
        // The shell (make-static.mjs) discovers this real name and points the
        // <script> tag at it. The SSR bundle keeps its plain entry-ssr name —
        // it is not loaded by the page.
        entryFileNames: isSsrBuild ? '[name].js' : 'spa.[hash].js',
      },
    },
  },
}));

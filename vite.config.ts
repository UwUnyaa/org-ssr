import orga from '@orgajs/rollup';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), orga()],
  build: {
    ssr: 'src/entry-ssr.tsx',
    outDir: 'dist-ssr',
    emptyOutDir: true,
  },
});

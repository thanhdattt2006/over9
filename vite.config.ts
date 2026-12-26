import { defineConfig } from 'vite';

export default defineConfig({
  // Relative base works identically on custom domains (https://over9.tdat.dev/),
  // GitHub Pages subpaths (https://<user>.github.io/over9/), and local dev/preview.
  base: './',
  server: {
    port: 5173,
    open: false,
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
        },
      },
    },
  },
});

import { defineConfig } from 'vite';

export default defineConfig({
  // Relative base ensures seamless deployment on GitHub Pages subpaths
  // (https://<user>.github.io/<repo>/) as well as custom domains and local dev.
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

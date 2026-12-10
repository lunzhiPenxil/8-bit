import { defineConfig } from 'vite';
import { pagesPlugin } from './scripts/plugin-templates.js';
import { inlineSingle } from './scripts/plugin-inline.js';
import { generateServiceWorker } from './scripts/plugin-sw.js';

export default defineConfig(({ mode }) => {
  const single = mode === 'single';
  return {
    base: './',
    publicDir: single ? false : 'public',
    server: { open: '/app.html' },
    build: {
      outDir: single ? 'dist-single' : 'dist',
      emptyOutDir: true,
      assetsInlineLimit: single ? 40 * 1024 : 4096,
      rollupOptions: {
        input: { index: 'app.html' }
      }
    },
    plugins: [
      pagesPlugin(),
      single ? inlineSingle() : generateServiceWorker()
    ]
  };
});

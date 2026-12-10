import { defineConfig } from 'vite';
import { inlineSingle } from './scripts/plugin-inline.js';
import { generateServiceWorker } from './scripts/plugin-sw.js';

export default defineConfig(({ mode }) => {
  const single = mode === 'single';
  return {
    base: './',
    publicDir: single ? false : 'public',
    build: {
      outDir: single ? 'dist-single' : 'dist',
      emptyOutDir: true,
      assetsInlineLimit: single ? 40 * 1024 : 4096,
      rollupOptions: {
        input: single
          ? { single: 'single.html' }
          : {
              index: 'index.html',
              series: 'series.html',
              custom: 'custom.html',
              journey: 'journey.html',
              publish: 'publish.html',
              about: 'about.html'
            }
      }
    },
    plugins: single ? [inlineSingle()] : [generateServiceWorker()]
  };
});

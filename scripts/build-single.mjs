/* 单文件构建：逐页构建，每个页面产出一个自包含 HTML（JS/CSS/图标全部内联）。 */
import { build } from 'vite';

const pages = ['index', 'series', 'custom', 'journey', 'publish', 'about'];

for (let i = 0; i < pages.length; i++) {
  const page = pages[i];
  await build({
    configFile: 'vite.config.js',
    mode: 'single',
    build: {
      rollupOptions: { input: page + '.html' },
      outDir: 'dist-single',
      emptyOutDir: i === 0
    }
  });
  console.log('single-file built: dist-single/' + page + '.html');
}

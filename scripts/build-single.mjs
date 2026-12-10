/* 单文件构建：构建 single.html 壳，把 6 个页面片段与全部资源内联为 dist-single/index.html */
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'vite';

await build({
  configFile: 'vite.config.js',
  mode: 'single'
});

const src = path.resolve('dist-single/single.html');
const dst = path.resolve('dist-single/index.html');
if (fs.existsSync(src)) {
  if (fs.existsSync(dst)) fs.rmSync(dst);
  fs.renameSync(src, dst);
}
console.log('single-file built: dist-single/index.html');

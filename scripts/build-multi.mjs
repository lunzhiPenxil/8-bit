/* 多文件构建：构建 SPA 壳，输出 dist/index.html + assets（JS/CSS 外链），并生成 sw.js。 */
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'vite';

await build({
  configFile: 'vite.config.js'
});

const src = path.resolve('dist/app.html');
const dst = path.resolve('dist/index.html');
if (fs.existsSync(src)) {
  if (fs.existsSync(dst)) fs.rmSync(dst);
  fs.renameSync(src, dst);
}
console.log('multi-file built: dist/index.html + assets');

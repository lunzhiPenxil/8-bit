/* 单文件构建插件：
 * 1. 从 6 个页面 HTML 提取 body 片段，注入到 single.html 的模板占位符；
 * 2. 把打包后的 JS / CSS / 图标内联进唯一的 HTML。
 */
import fs from 'node:fs';
import path from 'node:path';

const PAGES = [
  { page: 'home', file: 'index.html' },
  { page: 'series', file: 'series.html' },
  { page: 'custom', file: 'custom.html' },
  { page: 'journey', file: 'journey.html' },
  { page: 'publish', file: 'publish.html' },
  { page: 'about', file: 'about.html' }
];

function attr(tag, name) {
  const m = new RegExp(name + '="([^"]*)"', 'i').exec(tag);
  return m ? m[1] : null;
}

function escapeAttr(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function buildTemplates() {
  return PAGES.map((p) => {
    const html = fs.readFileSync(p.file, 'utf8');
    const m = /<body([^>]*)>([\s\S]*?)<\/body>/i.exec(html);
    if (!m) throw new Error('body not found: ' + p.file);
    const attrs = m[1];
    const inner = m[2].replace(/<script[\s\S]*?<\/script>/gi, '');
    const tzh = attr(attrs, 'data-title-zh') || '';
    const ten = attr(attrs, 'data-title-en') || '';
    const bodyClass = (attr(attrs, 'class') || '')
      .split(/\s+/)
      .filter((c) => c && c !== 'lang-zh' && c !== 'lang-en')
      .join(' ');
    return '<template data-page="' + p.page + '"' +
      ' data-title-zh="' + escapeAttr(tzh) + '"' +
      ' data-title-en="' + escapeAttr(ten) + '"' +
      ' data-body-class="' + escapeAttr(bodyClass) + '">\n' +
      inner + '\n</template>';
  }).join('\n');
}

export function inlineSingle() {
  return {
    name: 'chip8-inline-single',
    enforce: 'post',
    generateBundle(options, bundle) {
      let faviconData = null;
      try {
        const iconPath = path.resolve('public/assets/favicon.svg');
        faviconData = 'data:image/svg+xml;base64,' + fs.readFileSync(iconPath).toString('base64');
      } catch (e) {
        /* 图标缺失时保留原引用 */
      }

      const templates = buildTemplates();

      for (const [fileName, item] of Object.entries(bundle)) {
        if (!fileName.endsWith('.html')) continue;
        let html = item.source;

        html = html.replace('<!--PAGE_TEMPLATES-->', templates);

        html = html.replace(/<link\b[^>]*>/gi, (tag) => {
          const rel = (attr(tag, 'rel') || '').toLowerCase();
          const href = attr(tag, 'href');
          if (rel === 'manifest' || rel === 'modulepreload') return '';
          if (rel === 'stylesheet' && href) {
            const key = href.replace(/^\.?\//, '');
            const css = bundle[key];
            if (css) {
              delete bundle[key];
              return '<style>\n' + css.source + '\n</style>';
            }
          }
          if (rel === 'icon' && faviconData) {
            return '<link rel="icon" href="' + faviconData + '">';
          }
          return tag;
        });

        html = html.replace(/<script\b[^>]*><\/script>/gi, (tag) => {
          const src = attr(tag, 'src');
          if (!src) return tag;
          const key = src.replace(/^\.?\//, '');
          const chunk = bundle[key];
          if (!chunk) return tag;
          delete bundle[key];
          return '<script type="module">\n' + chunk.code + '\n</script>';
        });

        item.source = html;
      }
    }
  };
}

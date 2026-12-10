/* 页面片段插件：把 6 个源码页面的 body 片段注入 SPA 壳的模板占位符。
 * 同时支持 dev（transformIndexHtml）与 build（generateBundle）。
 */
import fs from 'node:fs';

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

export function pagesPlugin() {
  return {
    name: 'chip8-pages',
    transformIndexHtml(html) {
      return html.replace('<!--PAGE_TEMPLATES-->', buildTemplates());
    },
    generateBundle(options, bundle) {
      for (const [fileName, item] of Object.entries(bundle)) {
        if (!fileName.endsWith('.html')) continue;
        item.source = item.source.replace('<!--PAGE_TEMPLATES-->', buildTemplates());
      }
    }
  };
}

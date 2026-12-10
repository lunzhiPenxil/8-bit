/* 单文件构建插件：把每个页面的 JS / CSS / 图标内联进 HTML。
 * 单文件模式每次只构建一个页面（见 scripts/build-single.mjs），因此入口只有一个 chunk。
 */
import fs from 'node:fs';
import path from 'node:path';

function attr(tag, name) {
  const m = new RegExp(name + '="([^"]*)"', 'i').exec(tag);
  return m ? m[1] : null;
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

      for (const [fileName, item] of Object.entries(bundle)) {
        if (!fileName.endsWith('.html')) continue;
        let html = item.source;

        /* 链接：样式表内联、manifest 移除、图标换成 data URL */
        html = html.replace(/<link\b[^>]*>/gi, (tag) => {
          const rel = (attr(tag, 'rel') || '').toLowerCase();
          const href = attr(tag, 'href');
          if (rel === 'manifest') return '';
          if (rel === 'modulepreload') return '';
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

        /* 入口脚本内联 */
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

/* 多文件构建插件：构建完成后扫描 dist，生成带精确资源清单的 Service Worker。
 * 预缓存全部页面、脚本、样式、图标与 manifest，cache-first；版本取自 js/config.js。
 */
import fs from 'node:fs';
import path from 'node:path';

function readVersion() {
  try {
    const cfg = fs.readFileSync('js/config.js', 'utf8');
    const m = /Chip\.VERSION\s*=\s*'([^']+)'/.exec(cfg);
    return m ? m[1] : Date.now().toString(36);
  } catch (e) {
    return Date.now().toString(36);
  }
}

function walk(dir, prefix, out) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    const rel = prefix + '/' + entry.name;
    if (entry.isDirectory()) {
      walk(full, rel, out);
    } else {
      out.push(rel);
    }
  }
  return out;
}

export function generateServiceWorker() {
  return {
    name: 'chip8-service-worker',
    apply: 'build',
    closeBundle() {
      const outDir = path.resolve('dist');
      if (!fs.existsSync(outDir)) return;

      const files = walk(outDir, '', []).filter((f) => {
        if (f === '/sw.js') return false;
        return /\.(html|css|js|png|svg|webmanifest)$/i.test(f);
      });
      const assets = ['./'].concat(files.map((f) => (f === '/app.html' ? './index.html' : '.' + f)));
      const version = readVersion();

      const sw = [
        '/* 8-Bit Chiptune — generated Service Worker (build ' + version + ') */',
        "var CACHE_VERSION = 'chip8-v" + version + "';",
        'var ASSETS = ' + JSON.stringify(assets, null, 2) + ';',
        '',
        "self.addEventListener('install', function (e) {",
        "  e.waitUntil(caches.open(CACHE_VERSION).then(function (cache) {",
        '    return cache.addAll(ASSETS);',
        '  }).then(function () {',
        '    return self.skipWaiting();',
        '  }));',
        '});',
        '',
        "self.addEventListener('activate', function (e) {",
        '  e.waitUntil(caches.keys().then(function (keys) {',
        '    return Promise.all(keys.filter(function (k) {',
        '      return k !== CACHE_VERSION;',
        '    }).map(function (k) {',
        '      return caches.delete(k);',
        '    }));',
        '  }).then(function () {',
        '    return self.clients.claim();',
        '  }));',
        '});',
        '',
        "self.addEventListener('fetch', function (e) {",
        "  if (e.request.method !== 'GET') return;",
        '  var url = new URL(e.request.url);',
        '  if (url.origin !== location.origin) return;',
        '  e.respondWith(',
        '    caches.match(e.request).then(function (hit) {',
        '      if (hit) return hit;',
        '      return fetch(e.request).then(function (res) {',
        '        var copy = res.clone();',
        '        caches.open(CACHE_VERSION).then(function (cache) {',
        '          cache.put(e.request, copy);',
        '        });',
        '        return res;',
        '      }).catch(function () {',
        "        return caches.match('./index.html');",
        '      });',
        '    })',
        '  );',
        '});',
        ''
      ].join('\n');

      fs.writeFileSync(path.join(outDir, 'sw.js'), sw);
      console.log('generated dist/sw.js with ' + assets.length + ' assets (cache chip8-v' + version + ')');
    }
  };
}

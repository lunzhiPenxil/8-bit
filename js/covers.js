/* 8-Bit Chiptune — 系列像素封面生成器
 * 用低分辨率 Canvas（96×60）+ 确定性伪随机，按系列种子绘制 8-bit 风景。
 * 结果缓存为 dataURL，供首页卡片与系列页横幅使用。
 */
(function () {
  'use strict';
  var Chip = (window.Chip = window.Chip || {});

  var W = 96;
  var H = 60;
  var cache = {};

  /* mulberry32：小而稳定的确定性 PRNG */
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  var PALETTES = {
    classic: {
      sky1: '#1b1b3f', sky2: '#0a0a18',
      star: '#cfe8ff', star2: '#f6a8d8',
      sun: '#f6a', mountain: '#14142a',
      ground: '#0b0b16', grid: '#7cf'
    },
    'deep-space': {
      sky1: '#071026', sky2: '#01030c',
      star: '#dfe9ff', star2: '#8af',
      planet: '#6a8fca', planetDark: '#3c5a94', ring: '#9fc0ff',
      ground: '#02040a', grid: '#456'
    },
    arcade: {
      sky1: '#2a0f22', sky2: '#0c0510',
      star: '#ffd8a8', star2: '#f6a',
      sun: '#ff8', building: '#180a16',
      ground: '#0a040c', grid: '#f6a'
    },
    'neon-city': {
      sky1: '#0a1024', sky2: '#05060f',
      star: '#cde', star2: '#7cf',
      building: '#0c1220', window: '#9f7',
      ground: '#060812', grid: '#7cf'
    }
  };

  function px(g, x, y, color, w, h) {
    g.fillStyle = color;
    g.fillRect(Math.round(x), Math.round(y), w || 1, h || 1);
  }

  function drawStars(g, rand, pal, maxY, count) {
    for (var i = 0; i < count; i++) {
      var x = Math.floor(rand() * W);
      var y = Math.floor(rand() * maxY);
      px(g, x, y, rand() < 0.22 ? pal.star2 : pal.star);
      if (rand() < 0.12) {
        px(g, x - 1, y, pal.star);
        px(g, x + 1, y, pal.star);
        px(g, x, y - 1, pal.star);
        px(g, x, y + 1, pal.star);
      }
    }
  }

  function drawMountain(g, rand, baseY, color, maxPeak) {
    var x = -6;
    while (x < W) {
      var peakW = 16 + Math.floor(rand() * 20);
      var peakH = 8 + Math.floor(rand() * maxPeak);
      var cx = x + peakW / 2;
      for (var i = 0; i < peakW; i++) {
        var xx = Math.round(x + i);
        if (xx < 0 || xx >= W) continue;
        var dist = Math.abs(xx - cx) / (peakW / 2);
        var top = Math.round(baseY - peakH * (1 - dist));
        if (top < baseY) px(g, xx, top, color, 1, baseY - top);
      }
      x += Math.round(peakW * 0.6);
    }
  }

  function drawClassic(g, rand, pal, horizon) {
    /* 落日圆盘（像素阶梯圆） */
    var cx = Math.round(W * 0.68);
    var cy = horizon - 12;
    var r = 9;
    for (var y = -r; y <= r; y++) {
      for (var x = -r; x <= r; x++) {
        if (x * x + y * y <= r * r) {
          px(g, cx + x, cy + y, pal.sun);
        }
      }
    }
    /* 山峦两层 */
    drawMountain(g, rand, horizon, '#101020', 10);
    drawMountain(g, rand, horizon, pal.mountain, 16);
    /* 霓虹网格地面 */
    g.fillStyle = pal.ground;
    g.fillRect(0, horizon, W, H - horizon);
    for (var gy = horizon + 3; gy < H; gy += 4) {
      px(g, 0, gy, pal.grid, W, 1);
    }
    for (var gx = 2; gx < W; gx += 6) {
      px(g, gx, horizon, pal.grid, 1, H - horizon);
    }
    /* 扫描线 */
    for (var sy = 0; sy < H; sy += 2) {
      g.fillStyle = 'rgba(0,0,0,0.10)';
      g.fillRect(0, sy, W, 1);
    }
  }

  function drawDeepSpace(g, rand, pal, horizon) {
    drawStars(g, rand, pal, H, 90);
    /* 星云噪点 */
    for (var i = 0; i < 60; i++) {
      px(g, Math.floor(rand() * W), Math.floor(rand() * H), 'rgba(120,160,255,0.18)');
    }
    /* 行星 */
    var cx = Math.round(W * 0.3);
    var cy = Math.round(H * 0.42);
    var r = 13;
    for (var y = -r; y <= r; y++) {
      for (var x = -r; x <= r; x++) {
        if (x * x + y * y <= r * r) {
          var shade = x < -3 ? pal.planetDark : pal.planet;
          px(g, cx + x, cy + y, shade);
        }
      }
    }
    /* 行星环（椭圆近似） */
    for (var t = 0; t < 120; t++) {
      var ang = (t / 120) * Math.PI * 2;
      var ex = Math.round(cx + Math.cos(ang) * 20);
      var ey = Math.round(cy + Math.sin(ang) * 5);
      if (Math.abs(ey - cy) > 2 || Math.abs(ex - cx) > 13) px(g, ex, ey, pal.ring);
    }
    /* 地面剪影 */
    g.fillStyle = pal.ground;
    g.fillRect(0, H - 6, W, 6);
    px(g, 0, H - 6, pal.grid, W, 1);
    for (var sy = 0; sy < H; sy += 2) {
      g.fillStyle = 'rgba(0,0,0,0.10)';
      g.fillRect(0, sy, W, 1);
    }
  }

  function drawBuildings(g, rand, pal, baseY, opts) {
    var x = 0;
    while (x < W) {
      var bw = 4 + Math.floor(rand() * 8);
      var bh = 6 + Math.floor(rand() * (opts.maxH - 6));
      var top = baseY - bh;
      px(g, x, top, pal.building, bw, bh);
      /* 窗户灯 */
      for (var wy = top + 2; wy < baseY - 1; wy += 3) {
        for (var wx = x + 1; wx < x + bw - 1; wx += 3) {
          if (rand() < opts.litRate) {
            px(g, wx, wy, rand() < 0.3 ? opts.window2 : opts.window);
          }
        }
      }
      x += bw + 1;
    }
  }

  function drawArcade(g, rand, pal, horizon) {
    /* 像素云 */
    for (var c = 0; c < 3; c++) {
      var cx = Math.floor(rand() * W);
      var cy = 6 + Math.floor(rand() * 12);
      px(g, cx, cy, '#3a1a33', 10 + Math.floor(rand() * 8), 2);
      px(g, cx + 2, cy - 2, '#3a1a33', 6, 2);
    }
    drawBuildings(g, rand, pal, horizon + 6, {
      maxH: 26, litRate: 0.5, window: '#ffd84a', window2: '#f6a'
    });
    /* 地面 */
    var baseY = horizon + 6;
    g.fillStyle = pal.ground;
    g.fillRect(0, baseY, W, H - baseY);
    /* 透视线 */
    var depth = H - baseY;
    for (var i = -4; i <= 4; i++) {
      var x0 = W / 2 + i * 8;
      var x1 = W / 2 + i * 22;
      for (var s = 0; s <= depth; s++) {
        var xx = Math.round(x0 + (x1 - x0) * (s / depth));
        px(g, xx, baseY + s, pal.grid);
      }
    }
    for (var gy = baseY + 3; gy < H; gy += 4) {
      px(g, 0, gy, pal.grid, W, 1);
    }
    for (var sy = 0; sy < H; sy += 2) {
      g.fillStyle = 'rgba(0,0,0,0.10)';
      g.fillRect(0, sy, W, 1);
    }
  }

  function drawNeonCity(g, rand, pal, horizon) {
    drawStars(g, rand, pal, horizon, 40);
    /* 城市天际线两层 */
    drawBuildings(g, rand, pal, horizon + 4, {
      maxH: 30, litRate: 0.42, window: pal.window, window2: '#7cf'
    });
    g.globalAlpha = 0.55;
    drawBuildings(g, rand, pal, horizon + 4, {
      maxH: 18, litRate: 0.3, window: '#456', window2: '#67a'
    });
    g.globalAlpha = 1;
    /* 湿地面与倒影 */
    g.fillStyle = pal.ground;
    g.fillRect(0, horizon + 4, W, H - horizon - 4);
    for (var i = 0; i < 18; i++) {
      var x = Math.floor(rand() * W);
      var y = horizon + 5 + Math.floor(rand() * (H - horizon - 6));
      px(g, x, y, rand() < 0.4 ? '#7cf' : '#9f7');
      px(g, x, y + 1, 'rgba(120,255,220,0.35)');
    }
    /* 雨丝 */
    for (var r = 0; r < 90; r++) {
      var rx = Math.floor(rand() * W);
      var ry = Math.floor(rand() * H);
      px(g, rx, ry, 'rgba(140,170,255,0.35)');
      px(g, rx - 1, ry + 1, 'rgba(140,170,255,0.18)');
    }
    for (var sy = 0; sy < H; sy += 2) {
      g.fillStyle = 'rgba(0,0,0,0.10)';
      g.fillRect(0, sy, W, 1);
    }
  }

  function generate(series) {
    if (cache[series.id]) return cache[series.id];
    var pal = PALETTES[series.id] || PALETTES.classic;
    var rand = rng(series.seed || 1);
    var c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    var g = c.getContext('2d');

    var grad = g.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, pal.sky1);
    grad.addColorStop(1, pal.sky2);
    g.fillStyle = grad;
    g.fillRect(0, 0, W, H);

    var horizon = Math.round(H * 0.62);
    if (series.id === 'classic') drawClassic(g, rand, pal, horizon);
    else if (series.id === 'deep-space') drawDeepSpace(g, rand, pal, horizon);
    else if (series.id === 'arcade') drawArcade(g, rand, pal, horizon);
    else if (series.id === 'neon-city') drawNeonCity(g, rand, pal, horizon);
    else drawClassic(g, rand, pal, horizon);

    /* 四角轻暗角，增强像素屏感 */
    var vg = g.createRadialGradient(W / 2, H / 2, H / 3, W / 2, H / 2, H);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.45)');
    g.fillStyle = vg;
    g.fillRect(0, 0, W, H);

    var url = c.toDataURL('image/png');
    cache[series.id] = url;
    return url;
  }

  Chip.Covers = {
    get: generate,
    width: W,
    height: H
  };
})();

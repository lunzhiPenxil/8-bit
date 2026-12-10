/* 8-Bit Chiptune — 像素可视化
 * 低分辨率 Canvas 像素场景：星空、山脊剪影、频谱柱、低频脉冲。
 * 由播放器的 rAF 循环每帧调用 draw()，主题色取自 CSS 变量 --accent。
 */
(function () {
  'use strict';
  var Chip = (window.Chip = window.Chip || {});

  var W = 112;
  var H = 48;

  function create(canvas, options) {
    options = options || {};
    canvas.width = W;
    canvas.height = H;
    var ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    var accent = options.accent || '#7cf';
    var frame = 0;
    var pulse = 0;
    var lastBass = 0;
    var stars = [];
    var ridges = [];

    function initScene() {
      stars = [];
      for (var i = 0; i < 42; i++) {
        stars.push({
          x: Math.floor(Math.random() * W),
          y: 3 + Math.floor(Math.random() * 20),
          phase: Math.random() * Math.PI * 2,
          speed: 0.5 + Math.random()
        });
      }
      ridges = [];
      for (var r = 0; r < 2; r++) {
        var pts = [];
        var base = 30 + r * 5;
        var amp = 5 + r * 4;
        for (var x = 0; x < W; x += 4) {
          pts.push(base - Math.floor(Math.random() * amp));
        }
        ridges.push(pts);
      }
    }

    function readAccent() {
      var v = getComputedStyle(document.body).getPropertyValue('--accent').trim();
      if (/^#[0-9a-f]{3,6}$/i.test(v)) accent = v;
    }

    function hexToRgb(hex) {
      var h = hex.replace('#', '');
      if (h.length === 3) {
        h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      }
      var m = /^([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(h);
      if (!m) return { r: 124, g: 204, b: 255 };
      return { r: parseInt(m[1], 16), g: parseInt(m[2], 16), b: parseInt(m[3], 16) };
    }

    function draw() {
      frame++;
      if (frame % 30 === 1) readAccent();

      var playing = Chip.Engine && Chip.Engine.isPlaying();
      var spec = playing ? Chip.Engine.getSpectrum() : null;

      var bass = 0;
      var mid = 0;
      var high = 0;
      if (spec) {
        var i;
        for (i = 0; i < 8; i++) bass += spec[i] || 0;
        for (i = 8; i < 24; i++) mid += spec[i] || 0;
        for (i = 24; i < 48; i++) high += spec[i] || 0;
        bass /= 8;
        mid /= 16;
        high /= 24;
      }

      if (bass > lastBass + 18) pulse = 1;
      lastBass = bass;
      pulse *= 0.9;

      var rgb = hexToRgb(accent);
      function a(alpha) {
        return 'rgba(' + rgb.r + ',' + rgb.g + ',' + rgb.b + ',' + alpha + ')';
      }

      /* 背景 */
      ctx.fillStyle = '#05050c';
      ctx.fillRect(0, 0, W, H);

      /* 星点闪烁（高频驱动） */
      for (var s = 0; s < stars.length; s++) {
        var st = stars[s];
        var tw = 0.25 + 0.75 * Math.abs(Math.sin(frame * 0.035 * st.speed + st.phase)) * (0.35 + high / 255);
        ctx.fillStyle = 'rgba(200,220,255,' + tw.toFixed(2) + ')';
        ctx.fillRect(st.x, st.y, 1, 1);
      }

      /* 山脊剪影 */
      for (var g = 0; g < ridges.length; g++) {
        var pts = ridges[g];
        ctx.fillStyle = g === 0 ? '#0b0b18' : '#101024';
        for (var x2 = 0; x2 < pts.length; x2++) {
          var top = pts[x2];
          ctx.fillRect(x2 * 4, top, 4, 44 - top);
        }
      }

      /* 地平线光晕（低频脉冲） */
      ctx.fillStyle = a(0.06 + pulse * 0.3);
      ctx.fillRect(0, 42, W, 1);
      ctx.fillRect(0, 43, W, 1);

      /* 频谱柱 */
      var bars = 22;
      var step = W / bars;
      for (var b = 0; b < bars; b++) {
        var v = spec ? (spec[Math.floor(b * 64 / bars)] || 0) : 0;
        var h = Math.max(1, Math.round((v / 255) * 20));
        var bx = Math.round(b * step);
        var bw = Math.max(2, Math.floor(step) - 1);
        ctx.fillStyle = a(0.4 + 0.6 * (v / 255));
        ctx.fillRect(bx, 44 - h, bw, h);
        ctx.fillStyle = 'rgba(255,255,255,' + (0.2 + v / 400).toFixed(2) + ')';
        ctx.fillRect(bx, 44 - h - 1, bw, 1);
      }

      /* 地面 */
      ctx.fillStyle = a(0.55);
      ctx.fillRect(0, 45, W, 1);
      ctx.fillStyle = '#030308';
      ctx.fillRect(0, 46, W, 2);

      /* 脉冲火花 */
      if (pulse > 0.3) {
        for (var p = 0; p < 6; p++) {
          ctx.fillStyle = 'rgba(255,255,255,' + (pulse * 0.55).toFixed(2) + ')';
          ctx.fillRect(Math.floor(Math.random() * W), 30 + Math.floor(Math.random() * 14), 1, 1);
        }
      }
    }

    function reset() {
      frame = 0;
      pulse = 0;
      lastBass = 0;
      draw();
    }

    initScene();
    reset();

    return {
      draw: draw,
      reset: reset
    };
  }

  Chip.PixelViz = { create: create };
})();

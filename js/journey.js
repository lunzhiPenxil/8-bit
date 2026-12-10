/* 8-Bit Chiptune — 随机旅程
 * 保守随机：调性、速度、音色与效果在风格模板范围内缓慢漂移，
 * 每首播完自动生成下一首并无缝衔接播放。
 */
(function () {
  'use strict';
  var Chip = window.Chip;
  var engine = Chip.Engine;

  var TEMPLATES = [
    {
      name: { zh: '漫步', en: 'Stroll' },
      bpm: [84, 104], modes: ['major', 'pentatonic', 'dorian'],
      waves: ['triangle', 'sine'],
      swing: [0, 0.25], cutoff: [0.6, 0.85], echo: [0.1, 0.3], reverb: [0.15, 0.35],
      noteLen: [1.0, 1.6]
    },
    {
      name: { zh: '夜行', en: 'Night Drive' },
      bpm: [100, 124], modes: ['minor', 'dorian'],
      waves: ['square', 'sawtooth'],
      swing: [0.2, 0.4], cutoff: [0.75, 0.95], echo: [0.08, 0.2], reverb: [0.05, 0.15],
      noteLen: [0.7, 1.0]
    },
    {
      name: { zh: '像素', en: 'Pixel' },
      bpm: [130, 160], modes: ['major', 'minor'],
      waves: ['square'],
      swing: [0, 0.12], cutoff: [0.9, 1], echo: [0, 0.08], reverb: [0, 0.06],
      noteLen: [0.5, 0.7]
    },
    {
      name: { zh: '摇篮', en: 'Lull' },
      bpm: [70, 88], modes: ['major', 'pentatonic'],
      waves: ['sine', 'triangle'],
      swing: [0, 0.2], cutoff: [0.45, 0.65], echo: [0.2, 0.4], reverb: [0.3, 0.55],
      noteLen: [1.4, 1.9]
    }
  ];

  var BARS = 8;
  var VIZ_BARS = 24;
  var MIN_H = 8;

  var journey = { step: 0, templateIndex: 0, cfg: null, track: null };
  var playing = false;
  var vizBars = [];
  var cells = [];
  var rafId = null;
  var vizUsableH = 100;

  var btn = document.getElementById('btnJourney');
  var vizEl = document.getElementById('viz');
  var barGrid = document.getElementById('barGrid');
  var stepEl = document.getElementById('journeyStep');
  var styleEl = document.getElementById('journeyStyle');
  var metaEl = document.getElementById('journeyMeta');
  var volSlider = document.getElementById('volSlider');
  var volVal = document.getElementById('volVal');

  function randRange(a, b) {
    return a + Math.random() * (b - a);
  }

  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function round2(v) {
    return Math.round(v * 100) / 100;
  }

  /* 保守演化：多数参数沿用上一首，只在模板范围内小幅抖动 */
  function nextConfig() {
    var prev = journey.cfg;
    if (!prev) {
      journey.templateIndex = Math.floor(Math.random() * TEMPLATES.length);
    } else if (Math.random() < 0.3) {
      var dir = Math.random() < 0.5 ? -1 : 1;
      journey.templateIndex = (journey.templateIndex + dir + TEMPLATES.length) % TEMPLATES.length;
    }

    var t = TEMPLATES[journey.templateIndex];
    var cfg = {};

    if (prev) {
      cfg.bpm = Math.round(clamp(prev.bpm + randRange(-6, 6), t.bpm[0], t.bpm[1]));
      cfg.root = Math.random() < 0.65 ? prev.root : pick(Chip.ROOTS);
      cfg.mode = Math.random() < 0.6 ? prev.mode : pick(t.modes);
      cfg.leadWave = Math.random() < 0.8 ? prev.leadWave : pick(t.waves);
      cfg.bassWave = Math.random() < 0.8 ? prev.bassWave : pick(t.waves);
      cfg.swing = clamp(prev.swing + randRange(-0.03, 0.03), t.swing[0], t.swing[1]);
      cfg.cutoff = clamp(prev.cutoff + randRange(-0.04, 0.04), t.cutoff[0], t.cutoff[1]);
      cfg.echo = clamp(prev.echo + randRange(-0.03, 0.03), t.echo[0], t.echo[1]);
      cfg.reverb = clamp(prev.reverb + randRange(-0.03, 0.03), t.reverb[0], t.reverb[1]);
      cfg.noteLen = clamp(prev.noteLen + randRange(-0.08, 0.08), t.noteLen[0], t.noteLen[1]);
    } else {
      cfg.bpm = Math.round(randRange(t.bpm[0], t.bpm[1]));
      cfg.root = pick(Chip.ROOTS);
      cfg.mode = pick(t.modes);
      cfg.leadWave = pick(t.waves);
      cfg.bassWave = pick(t.waves);
      cfg.swing = randRange(t.swing[0], t.swing[1]);
      cfg.cutoff = randRange(t.cutoff[0], t.cutoff[1]);
      cfg.echo = randRange(t.echo[0], t.echo[1]);
      cfg.reverb = randRange(t.reverb[0], t.reverb[1]);
      cfg.noteLen = randRange(t.noteLen[0], t.noteLen[1]);
    }

    cfg.swing = round2(cfg.swing);
    cfg.cutoff = round2(cfg.cutoff);
    cfg.echo = round2(cfg.echo);
    cfg.reverb = round2(cfg.reverb);
    cfg.noteLen = round2(cfg.noteLen);

    journey.cfg = cfg;
    return cfg;
  }

  function buildTrack() {
    var cfg = nextConfig();
    var melody = [];
    for (var b = 0; b < BARS; b++) {
      melody.push([null, null, null, null, null, null, null, null]);
    }
    var track = {
      id: 'journey',
      series: 'journey',
      name: { zh: '旅程', en: 'Journey' },
      bpm: cfg.bpm,
      key: { root: cfg.root, mode: cfg.mode },
      melody: melody,
      bass: [],
      drums: {},
      leadVol: 0.08,
      bassVol: 0.22,
      drumVol: 1,
      noteLen: cfg.noteLen,
      octave: 0,
      swing: cfg.swing,
      cutoff: cfg.cutoff,
      echo: cfg.echo,
      reverb: cfg.reverb,
      leadWave: cfg.leadWave,
      bassWave: cfg.bassWave
    };
    Chip.Generate.fill(track);
    return track;
  }

  function updateInfo() {
    var lang = Chip.getLang();
    stepEl.textContent = lang === 'zh'
      ? '第 ' + journey.step + ' 首'
      : 'STEP ' + journey.step;
    if (!journey.cfg) {
      styleEl.textContent = '—';
      metaEl.textContent = '';
      return;
    }
    var t = TEMPLATES[journey.templateIndex];
    styleEl.textContent = t.name[lang];
    metaEl.textContent = Chip.keyLabel(journey.cfg, lang) + ' · ' + journey.cfg.bpm + ' BPM';
  }

  function updateButton() {
    btn.textContent = playing ? Chip.t('stop') : Chip.t('startJourney');
  }

  /* ---------- 可视化 ---------- */
  function buildViz() {
    for (var i = 0; i < VIZ_BARS; i++) {
      var el = document.createElement('div');
      el.className = 'bar';
      vizEl.appendChild(el);
      vizBars.push(el);
    }
  }

  function measureViz() {
    var rect = vizEl.getBoundingClientRect();
    var cs = getComputedStyle(vizEl);
    var padTop = parseFloat(cs.paddingTop) || 0;
    var padBot = parseFloat(cs.paddingBottom) || 0;
    var borTop = parseFloat(cs.borderTopWidth) || 0;
    var borBot = parseFloat(cs.borderBottomWidth) || 0;
    vizUsableH = Math.max(30, rect.height - padTop - padBot - borTop - borBot - 4);
  }

  function updateViz() {
    var data = engine.getSpectrum();
    if (!data) return;
    var i;
    var peak = 0;
    for (i = 0; i < vizBars.length; i++) {
      var v = data[i * 2] || 0;
      if (v > peak) peak = v;
    }
    if (peak < 12) {
      for (i = 0; i < vizBars.length; i++) vizBars[i].style.height = MIN_H + 'px';
      return;
    }
    var range = vizUsableH - MIN_H;
    for (i = 0; i < vizBars.length; i++) {
      var vv = data[i * 2] || 0;
      vizBars[i].style.height = (MIN_H + (vv / peak) * range).toFixed(1) + 'px';
    }
  }

  function buildCells(n) {
    barGrid.innerHTML = '';
    cells = [];
    for (var i = 0; i < n; i++) {
      var el = document.createElement('div');
      el.className = 'cell';
      barGrid.appendChild(el);
      cells.push(el);
    }
  }

  function clearVisuals() {
    for (var i = 0; i < cells.length; i++) cells[i].classList.remove('on');
    for (var j = 0; j < vizBars.length; j++) vizBars[j].style.height = MIN_H + 'px';
  }

  /* ---------- 播放 ---------- */
  function tick() {
    if (!engine.isPlaying()) {
      rafId = null;
      return;
    }
    updateViz();
    var st = engine.getState();
    if (st.loopStartTime > 0 && cells.length && st.track) {
      var elapsed = st.currentTime - st.loopStartTime;
      if (elapsed >= 0) {
        var barDur = (60 / st.track.bpm) * 4;
        var bar = Math.floor(elapsed / barDur) % st.track.melody.length;
        for (var i = 0; i < cells.length; i++) {
          cells[i].classList.toggle('on', i === bar);
        }
      }
    }
    rafId = requestAnimationFrame(tick);
  }

  function startTick() {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(tick);
  }

  function playNext(switchAt) {
    journey.step++;
    var track = buildTrack();
    journey.track = track;
    playing = true;
    engine.play(track, {
      autoNext: true,
      onAutoNext: playNext,
      seamless: switchAt != null,
      startAt: switchAt
    });
    if (!cells.length) buildCells(BARS);
    clearVisuals();
    updateInfo();
    updateButton();
    startTick();
  }

  function start() {
    var ctx = engine.init();
    var go = function () {
      playNext();
    };
    if (ctx.state === 'suspended' && ctx.resume) {
      ctx.resume().then(go, go);
    } else {
      go();
    }
  }

  function stop() {
    engine.stop();
    playing = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    updateButton();
    clearVisuals();
  }

  /* ---------- 初始化 ---------- */
  function init() {
    Chip.UI.initPage();
    buildViz();
    measureViz();
    buildCells(BARS);

    var savedVol = Chip.Storage.getNumber(Chip.Storage.KEYS.volume, 0.6);
    engine.setVolume(savedVol);
    volSlider.value = Math.round(savedVol * 100);
    volVal.textContent = Math.round(savedVol * 100);

    btn.addEventListener('click', function () {
      if (playing) stop();
      else start();
    });

    volSlider.addEventListener('input', function () {
      var v = volSlider.value / 100;
      engine.setVolume(v);
      volVal.textContent = Math.round(v * 100);
      Chip.Storage.set(Chip.Storage.KEYS.volume, v);
    });

    document.addEventListener('chip:langchange', function () {
      updateInfo();
      updateButton();
    });

    window.addEventListener('resize', measureViz);
    updateInfo();
    updateButton();
  }

  init();
})();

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

  var VIZ_BARS = 24;
  var MIN_H = 8;

  var journey = { step: 0, templateIndex: 0, cfg: null, track: null, seed: null, seedName: null, bars: 8, seedCfg: null };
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
  /* 从某首曲目出发：选最接近的模板，并以该曲参数作为漂移起点 */
  function nearestTemplate(bpm) {
    var best = 0;
    var bd = Infinity;
    for (var i = 0; i < TEMPLATES.length; i++) {
      var mid = (TEMPLATES[i].bpm[0] + TEMPLATES[i].bpm[1]) / 2;
      var d = Math.abs(mid - bpm);
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }

  function initCfgFromSeed(track) {
    journey.templateIndex = nearestTemplate(track.bpm || 120);
    var bars = track.melody && track.melody.length ? track.melody.length : 8;
    journey.bars = Math.max(1, Math.min(32, bars));
    journey.cfg = {
      bpm: track.bpm || 120,
      root: (track.key && track.key.root) || 'C',
      mode: (track.key && track.key.mode) || 'minor',
      leadWave: track.leadWave || 'square',
      bassWave: track.bassWave || 'triangle',
      swing: track.swing || 0,
      cutoff: track.cutoff == null ? 1 : track.cutoff,
      echo: track.echo || 0,
      reverb: track.reverb || 0,
      noteLen: track.noteLen == null ? 0.92 : track.noteLen,
      leadVol: track.leadVol == null ? 0.08 : track.leadVol,
      bassVol: track.bassVol == null ? 0.22 : track.bassVol,
      drumVol: track.drumVol == null ? 1 : track.drumVol
    };
    /* 记住种子参数：漂移范围至少包含起点值，避免立刻被模板范围拉走 */
    journey.seedCfg = {
      bpm: journey.cfg.bpm,
      swing: journey.cfg.swing,
      cutoff: journey.cfg.cutoff,
      echo: journey.cfg.echo,
      reverb: journey.cfg.reverb,
      noteLen: journey.cfg.noteLen
    };
  }

  function loadSeed() {
    try {
      var raw = sessionStorage.getItem('chip8.journeySeed');
      if (!raw) return;
      sessionStorage.removeItem('chip8.journeySeed');
      var data = JSON.parse(raw);
      if (!data || !data.track || !Array.isArray(data.track.melody) || !data.track.melody.length) return;
      journey.seed = data.track;
      journey.seedName = data.name || data.track.name || null;
      initCfgFromSeed(data.track);
    } catch (e) {}
  }

  function seedRange(lo, hi, key) {
    if (!journey.seedCfg) return [lo, hi];
    var v = journey.seedCfg[key];
    return [Math.min(lo, v), Math.max(hi, v)];
  }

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
      var bpmRange = seedRange(t.bpm[0], t.bpm[1], 'bpm');
      var swingRange = seedRange(t.swing[0], t.swing[1], 'swing');
      var cutoffRange = seedRange(t.cutoff[0], t.cutoff[1], 'cutoff');
      var echoRange = seedRange(t.echo[0], t.echo[1], 'echo');
      var reverbRange = seedRange(t.reverb[0], t.reverb[1], 'reverb');
      var noteLenRange = seedRange(t.noteLen[0], t.noteLen[1], 'noteLen');

      cfg.bpm = Math.round(clamp(prev.bpm + randRange(-6, 6), bpmRange[0], bpmRange[1]));
      cfg.root = Math.random() < 0.7 ? prev.root : pick(Chip.ROOTS);
      cfg.mode = Math.random() < 0.65 ? prev.mode : pick(t.modes);
      cfg.leadWave = Math.random() < 0.8 ? prev.leadWave : pick(t.waves);
      cfg.bassWave = Math.random() < 0.8 ? prev.bassWave : pick(t.waves);
      cfg.swing = clamp(prev.swing + randRange(-0.03, 0.03), swingRange[0], swingRange[1]);
      cfg.cutoff = clamp(prev.cutoff + randRange(-0.04, 0.04), cutoffRange[0], cutoffRange[1]);
      cfg.echo = clamp(prev.echo + randRange(-0.03, 0.03), echoRange[0], echoRange[1]);
      cfg.reverb = clamp(prev.reverb + randRange(-0.03, 0.03), reverbRange[0], reverbRange[1]);
      cfg.noteLen = clamp(prev.noteLen + randRange(-0.08, 0.08), noteLenRange[0], noteLenRange[1]);
      cfg.leadVol = clamp((prev.leadVol == null ? 0.08 : prev.leadVol) + randRange(-0.005, 0.005), 0.04, 0.14);
      cfg.bassVol = clamp((prev.bassVol == null ? 0.22 : prev.bassVol) + randRange(-0.01, 0.01), 0.1, 0.32);
      cfg.drumVol = clamp((prev.drumVol == null ? 1 : prev.drumVol) + randRange(-0.02, 0.02), 0.6, 1);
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
      cfg.leadVol = 0.08;
      cfg.bassVol = 0.22;
      cfg.drumVol = 1;
    }

    cfg.swing = round2(cfg.swing);
    cfg.cutoff = round2(cfg.cutoff);
    cfg.echo = round2(cfg.echo);
    cfg.reverb = round2(cfg.reverb);
    cfg.noteLen = round2(cfg.noteLen);
    cfg.leadVol = round2(cfg.leadVol);
    cfg.bassVol = round2(cfg.bassVol);
    cfg.drumVol = round2(cfg.drumVol);

    journey.cfg = cfg;
    return cfg;
  }

  function buildTrack() {
    var cfg = nextConfig();
    var melody = [];
    for (var b = 0; b < journey.bars; b++) {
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
      leadVol: cfg.leadVol,
      bassVol: cfg.bassVol,
      drumVol: cfg.drumVol,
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
    if (journey.seedName && journey.step <= 1) {
      styleEl.textContent = journey.seedName[lang] || journey.seedName.zh || t.name[lang];
    } else {
      styleEl.textContent = t.name[lang];
    }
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
    var track;
    if (journey.step === 1 && journey.seed) {
      track = JSON.parse(JSON.stringify(journey.seed));
      track.series = 'journey';
    } else {
      track = buildTrack();
    }
    journey.track = track;
    playing = true;
    engine.play(track, {
      autoNext: true,
      onAutoNext: playNext,
      seamless: switchAt != null,
      startAt: switchAt
    });
    if (!cells.length || cells.length !== track.melody.length) {
      buildCells(track.melody.length);
    }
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
    loadSeed();
    buildViz();
    measureViz();
    buildCells(journey.bars);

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

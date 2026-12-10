/* 8-Bit Chiptune — 谱曲器页面逻辑
 * 状态管理、维度面板、试听与播放头、撤销/重做、小节管理、随机生成。
 */
(function () {
  'use strict';
  var Chip = window.Chip;
  var engine = Chip.Engine;
  var grid = Chip.GridEditor;

  var MAX_BARS = 32;
  var MIN_BARS = 1;

  var state = createState();
  var undoStack = [];
  var redoStack = [];
  var editSnapshot = null;
  var rafId = null;
  var syncers = [];

  function $(id) { return document.getElementById(id); }

  var btnPlay = $('btnPlay');
  var btnUndo = $('btnUndo');
  var btnRedo = $('btnRedo');
  var btnRandom = $('btnRandom');
  var btnClear = $('btnClear');
  var barCountEl = $('barCount');
  var viewToggle = $('viewToggle');

  /* ---------- 初始数据 ---------- */
  function emptyBars(bars, steps) {
    var out = [];
    for (var i = 0; i < bars; i++) {
      var bar = [];
      for (var s = 0; s < steps; s++) bar.push(null);
      out.push(bar);
    }
    return out;
  }

  function emptyDrums(bars) {
    var d = { kick: [], snare: [], hat: [], crash: [] };
    for (var i = 0; i < bars; i++) {
      d.kick.push('................');
      d.snare.push('................');
      d.hat.push('................');
      d.crash.push('................');
    }
    return d;
  }

  function createState() {
    var bars = 8;
    var drums = emptyDrums(bars);
    for (var i = 0; i < bars; i++) {
      drums.kick[i] = Chip.DRUM_PRESETS.basic.kick;
      drums.snare[i] = Chip.DRUM_PRESETS.basic.snare;
      drums.hat[i] = Chip.DRUM_PRESETS.basic.hat;
      drums.crash[i] = Chip.DRUM_PRESETS.basic.crash;
    }
    return {
      id: 'draft',
      series: 'custom',
      name: { zh: '未命名作品', en: 'Untitled' },
      bpm: 120,
      key: { root: 'C', mode: 'minor' },
      melody: emptyBars(bars, 8),
      bass: emptyBars(bars, 4),
      drums: drums,
      leadVol: 0.08, bassVol: 0.22, drumVol: 1,
      noteLen: 0.92, octave: 0, swing: 0,
      cutoff: 1, echo: 0, reverb: 0,
      leadWave: 'square', bassWave: 'triangle'
    };
  }

  /* ---------- 撤销 / 重做 ---------- */
  function snapshot() {
    return JSON.stringify({
      melody: state.melody,
      bass: state.bass,
      drums: state.drums,
      bpm: state.bpm,
      key: state.key,
      leadVol: state.leadVol, bassVol: state.bassVol, drumVol: state.drumVol,
      noteLen: state.noteLen, octave: state.octave, swing: state.swing,
      cutoff: state.cutoff, echo: state.echo, reverb: state.reverb,
      leadWave: state.leadWave, bassWave: state.bassWave
    });
  }

  function applySnapshot(json) {
    var data = JSON.parse(json);
    for (var k in data) {
      if (Object.prototype.hasOwnProperty.call(data, k)) state[k] = data[k];
    }
    grid.render();
    syncPanel();
  }

  function pushUndo() {
    undoStack.push(snapshot());
    if (undoStack.length > 60) undoStack.shift();
    redoStack = [];
    updateUndoBtns();
  }

  function onEditStart() {
    if (editSnapshot == null) editSnapshot = snapshot();
  }

  function onEditEnd() {
    if (editSnapshot == null) return;
    var before = editSnapshot;
    editSnapshot = null;
    if (before !== snapshot()) {
      undoStack.push(before);
      if (undoStack.length > 60) undoStack.shift();
      redoStack = [];
      updateUndoBtns();
    }
  }

  function undo() {
    if (!undoStack.length) return;
    redoStack.push(snapshot());
    applySnapshot(undoStack.pop());
    updateUndoBtns();
  }

  function redo() {
    if (!redoStack.length) return;
    undoStack.push(snapshot());
    applySnapshot(redoStack.pop());
    updateUndoBtns();
  }

  function updateUndoBtns() {
    btnUndo.disabled = !undoStack.length;
    btnRedo.disabled = !redoStack.length;
  }

  /* ---------- 面板 ---------- */
  function fillOptions(id, items) {
    var sel = $(id);
    sel.innerHTML = '';
    items.forEach(function (it) {
      var opt = document.createElement('option');
      opt.value = it.value;
      opt.textContent = it.label;
      sel.appendChild(opt);
    });
  }

  function buildSelects() {
    var lang = Chip.getLang();
    fillOptions('inRoot', Chip.ROOTS.map(function (r) {
      return { value: r, label: r };
    }));
    fillOptions('inScale', Object.keys(Chip.SCALES).map(function (k) {
      return { value: k, label: Chip.SCALE_LABELS[k][lang] };
    }));
    fillOptions('inLeadWave', Chip.WAVES.map(function (w) {
      return { value: w, label: Chip.WAVE_LABELS[w][lang] };
    }));
    fillOptions('inBassWave', Chip.WAVES.map(function (w) {
      return { value: w, label: Chip.WAVE_LABELS[w][lang] };
    }));
    fillOptions('inOctave', [-1, 0, 1].map(function (v) {
      return { value: String(v), label: (v > 0 ? '+' : '') + v };
    }));
  }

  function bindRange(inputId, outputId, get, set, format) {
    var input = $(inputId);
    var out = $(outputId);
    input.addEventListener('input', function () {
      var v = parseFloat(input.value);
      set(v);
      out.textContent = format(v);
    });
    syncers.push(function () {
      input.value = get();
      out.textContent = format(get());
    });
  }

  function bindPanel() {
    bindRange('inBpm', 'outBpm',
      function () { return state.bpm; },
      function (v) { state.bpm = v; },
      function (v) { return String(v); });

    bindRange('inSwing', 'outSwing',
      function () { return Math.round(state.swing * 100); },
      function (v) { state.swing = v / 100; },
      function (v) { return v + '%'; });

    bindRange('inCutoff', 'outCutoff',
      function () { return Math.round(state.cutoff * 100); },
      function (v) { state.cutoff = v / 100; },
      function (v) { return v + '%'; });

    bindRange('inEcho', 'outEcho',
      function () { return Math.round(state.echo * 100); },
      function (v) { state.echo = v / 100; },
      function (v) { return v + '%'; });

    bindRange('inReverb', 'outReverb',
      function () { return Math.round(state.reverb * 100); },
      function (v) { state.reverb = v / 100; },
      function (v) { return v + '%'; });

    bindRange('inLeadVol', 'outLeadVol',
      function () { return Math.round(state.leadVol * 100); },
      function (v) { state.leadVol = v / 100; },
      function (v) { return String(v); });

    bindRange('inBassVol', 'outBassVol',
      function () { return Math.round(state.bassVol * 100); },
      function (v) { state.bassVol = v / 100; },
      function (v) { return String(v); });

    bindRange('inDrumVol', 'outDrumVol',
      function () { return Math.round(state.drumVol * 100); },
      function (v) { state.drumVol = v / 100; },
      function (v) { return String(v); });

    bindRange('inNoteLen', 'outNoteLen',
      function () { return Math.round(state.noteLen * 100); },
      function (v) { state.noteLen = v / 100; },
      function (v) { return (v / 100).toFixed(2); });

    $('inRoot').addEventListener('change', function () {
      pushUndo();
      state.key.root = this.value;
      grid.snapAll();
    });

    $('inScale').addEventListener('change', function () {
      pushUndo();
      state.key.mode = this.value;
      grid.snapAll();
    });

    $('inOctave').addEventListener('change', function () {
      state.octave = parseInt(this.value, 10);
    });

    $('inLeadWave').addEventListener('change', function () {
      state.leadWave = this.value;
    });

    $('inBassWave').addEventListener('change', function () {
      state.bassWave = this.value;
    });

    $('inBpm').addEventListener('change', restartPlayback);

    document.querySelectorAll('[data-preset]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var preset = Chip.DRUM_PRESETS[btn.getAttribute('data-preset')];
        if (!preset) return;
        pushUndo();
        var bars = state.melody.length;
        for (var i = 0; i < bars; i++) {
          state.drums.kick[i] = preset.kick;
          state.drums.snare[i] = preset.snare;
          state.drums.hat[i] = preset.hat;
          state.drums.crash[i] = preset.crash;
        }
        grid.render();
      });
    });
  }

  function syncPanel() {
    syncers.forEach(function (fn) { fn(); });
    $('inRoot').value = state.key.root;
    $('inScale').value = state.key.mode;
    $('inOctave').value = String(state.octave);
    $('inLeadWave').value = state.leadWave;
    $('inBassWave').value = state.bassWave;
    updateBarCount();
    updatePlayBtn();
  }

  /* ---------- 播放 ---------- */
  function updatePlayBtn() {
    btnPlay.textContent = engine.isPlaying() ? Chip.t('stop') : Chip.t('composePlay');
  }

  function startPlayback() {
    var ctx = engine.init();
    var go = function () {
      engine.play(state, { autoNext: false });
      updatePlayBtn();
      startTick();
    };
    if (ctx.state === 'suspended' && ctx.resume) {
      ctx.resume().then(go, go);
    } else {
      go();
    }
  }

  function stopPlayback() {
    engine.stop();
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    grid.highlightCol(-1);
    updatePlayBtn();
  }

  function restartPlayback() {
    if (!engine.isPlaying()) return;
    engine.play(state, { autoNext: false });
  }

  function tick() {
    if (!engine.isPlaying()) {
      rafId = null;
      return;
    }
    var st = engine.getState();
    var spb = grid.getStepsPerBar();
    var elapsed = st.currentTime - st.loopStartTime;
    if (elapsed >= 0) {
      var barDur = (60 / state.bpm) * 4;
      var colDur = barDur / spb;
      var totalCols = state.melody.length * spb;
      var col = Math.floor(elapsed / colDur) % totalCols;
      grid.highlightCol(col);
    }
    rafId = requestAnimationFrame(tick);
  }

  function startTick() {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(tick);
  }

  /* ---------- 小节管理 ---------- */
  function updateBarCount() {
    barCountEl.textContent = state.melody.length + Chip.t('bars');
  }

  function addBar() {
    if (state.melody.length >= MAX_BARS) return;
    pushUndo();
    state.melody.push(emptyBars(1, 8)[0]);
    state.bass.push(emptyBars(1, 4)[0]);
    ['kick', 'snare', 'hat', 'crash'].forEach(function (v) {
      state.drums[v].push('................');
    });
    grid.render();
    updateBarCount();
  }

  function removeBar() {
    if (state.melody.length <= MIN_BARS) return;
    pushUndo();
    state.melody.pop();
    state.bass.pop();
    ['kick', 'snare', 'hat', 'crash'].forEach(function (v) {
      state.drums[v].pop();
    });
    grid.render();
    updateBarCount();
  }

  function copyBar() {
    if (state.melody.length >= MAX_BARS) return;
    pushUndo();
    state.melody.push(state.melody[state.melody.length - 1].slice());
    state.bass.push(state.bass[state.bass.length - 1].slice());
    ['kick', 'snare', 'hat', 'crash'].forEach(function (v) {
      var arr = state.drums[v];
      arr.push(arr[arr.length - 1]);
    });
    grid.render();
    updateBarCount();
  }

  /* ---------- 事件绑定 ---------- */
  function bindToolbar() {
    btnPlay.addEventListener('click', function () {
      if (engine.isPlaying()) stopPlayback();
      else startPlayback();
    });

    btnUndo.addEventListener('click', undo);
    btnRedo.addEventListener('click', redo);

    btnRandom.addEventListener('click', function () {
      pushUndo();
      Chip.Generate.fill(state);
      grid.render();
      updateBarCount();
    });

    btnClear.addEventListener('click', function () {
      if (!window.confirm(Chip.t('clearConfirm'))) return;
      pushUndo();
      state.melody = emptyBars(state.melody.length, 8);
      state.bass = emptyBars(state.bass.length, 4);
      state.drums = emptyDrums(state.melody.length);
      grid.render();
    });

    $('btnBarPlus').addEventListener('click', addBar);
    $('btnBarMinus').addEventListener('click', removeBar);
    $('btnBarCopy').addEventListener('click', copyBar);

    document.querySelectorAll('[data-lane]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var lane = btn.getAttribute('data-lane');
        document.querySelectorAll('.lane-tab').forEach(function (x) {
          x.classList.toggle('active', x === btn);
        });
        grid.setTab(lane);
        viewToggle.style.visibility = lane === 'drums' ? 'hidden' : 'visible';
      });
    });

    document.querySelectorAll('[data-view]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var v = btn.getAttribute('data-view');
        if (grid.getView() === v) return;
        pushUndo();
        document.querySelectorAll('[data-view]').forEach(function (x) {
          x.classList.toggle('active', x === btn);
        });
        grid.setView(v);
        grid.snapAll();
      });
    });
  }

  document.addEventListener('chip:langchange', function () {
    buildSelects();
    syncPanel();
    updateBarCount();
  });

  document.addEventListener('keydown', function (e) {
    var tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    var mod = e.ctrlKey || e.metaKey;
    if (!mod) return;
    var key = (e.key || '').toLowerCase();
    if (key === 'z') {
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
    } else if (key === 'y') {
      e.preventDefault();
      redo();
    }
  });

  /* ---------- 初始化 ---------- */
  Chip.UI.initPage();
  buildSelects();
  bindPanel();
  bindToolbar();
  grid.init({
    container: $('gridScroll'),
    state: state,
    onEditStart: onEditStart,
    onEditEnd: onEditEnd
  });
  syncPanel();
  updateUndoBtns();
})();

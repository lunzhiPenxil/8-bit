/* 8-Bit Chiptune — 谱曲器页面逻辑
 * 状态管理、维度面板、试听与播放头、撤销/重做、小节管理、随机生成、
 * 作品保存、草稿、分享与导出。
 */
var Chip = window.Chip;
Chip.Pages = Chip.Pages || {};
Chip.Pages.composer = function () {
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
  var dirty = true;
  var toastTimer = null;
  var publishUrlValue = '';

  function $(id) { return document.getElementById(id); }

  var btnPlay = $('btnPlay');
  var btnUndo = $('btnUndo');
  var btnRedo = $('btnRedo');
  var btnRandom = $('btnRandom');
  var btnClear = $('btnClear');
  var barCountEl = $('barCount');
  var viewToggle = $('viewToggle');
  var workNameInput = $('workName');
  var modal = $('modal');
  var modalTitle = $('modalTitle');
  var exportPane = $('exportPane');
  var publishPane = $('publishPane');
  var worksPane = $('worksPane');
  var publishUrlInput = $('publishUrl');
  var publishNote = $('publishNote');
  var publishQr = $('publishQr');
  var exportStatus = $('exportStatus');
  var publishAuthorInput = $('publishAuthor');
  var worksListEl = $('worksList');
  var toastEl = $('toast');
  var importFile = $('importFile');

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

  /* ---------- 提示 ---------- */
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toastEl.classList.remove('show');
    }, 2600);
  }

  function markDirty() { dirty = true; }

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
    markDirty();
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
    markDirty();
  }

  function undo() {
    if (!undoStack.length) return;
    redoStack.push(snapshot());
    applySnapshot(undoStack.pop());
    markDirty();
    updateUndoBtns();
  }

  function redo() {
    if (!redoStack.length) return;
    undoStack.push(snapshot());
    applySnapshot(redoStack.pop());
    markDirty();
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
      markDirty();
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
      markDirty();
    });

    $('inLeadWave').addEventListener('change', function () {
      state.leadWave = this.value;
      markDirty();
    });

    $('inBassWave').addEventListener('change', function () {
      state.bassWave = this.value;
      markDirty();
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
    grid.highlightRow(-1);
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
      var stepDur = barDur / spb;
      var totalRows = state.melody.length * spb;
      var row = Math.floor(elapsed / stepDur) % totalRows;
      grid.highlightRow(row);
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

  /* ---------- 作品与分享 ---------- */
  function applyTrack(track) {
    var res = Chip.Codec.validate(track);
    if (!res.ok) {
      toast(Chip.t('importFail'));
      return false;
    }
    var t = res.track;
    for (var k in t) {
      if (Object.prototype.hasOwnProperty.call(t, k)) state[k] = t[k];
    }
    workNameInput.value = t.name[Chip.getLang()] || t.name.zh || '';
    grid.render();
    syncPanel();
    updateBarCount();
    markDirty();
    return true;
  }

  function saveWork() {
    var name = workNameInput.value.trim();
    if (!name) name = Chip.getLang() === 'zh' ? '未命名作品' : 'Untitled';
    state.name = { zh: name, en: name };
    var work = Chip.Works.save(state);
    state.id = work.id;
    workNameInput.value = name;
    markDirty();
    toast(Chip.t('savedToast'));
  }

  function openModal(titleKey, pane) {
    modalTitle.textContent = Chip.t(titleKey);
    exportPane.hidden = pane !== 'export';
    publishPane.hidden = pane !== 'publish';
    worksPane.hidden = pane !== 'works';
    modal.hidden = false;
    if (pane === 'export') exportStatus.textContent = '';
    if (pane === 'publish') {
      if (publishAuthorInput) {
        publishAuthorInput.value = Chip.Storage.get(Chip.Storage.KEYS.author, '');
      }
      refreshPublish();
    }
    if (pane === 'works') renderWorks();
  }

  function closeModal() {
    modal.hidden = true;
  }

  function refreshPublish() {
    var author = publishAuthorInput ? publishAuthorInput.value.trim() : '';
    var url = Chip.Share.buildPublishUrl(state, author);
    publishUrlValue = url || '';
    publishUrlInput.value = url || '';
    if (!url) {
      publishNote.textContent = Chip.t('importFail');
      return;
    }
    publishNote.textContent = url.length + ' chars' +
      (url.length > 1800 ? ' · ' + Chip.t('longUrl') : '');
    try {
      Chip.Share.renderQr(publishQr, url);
    } catch (e) {
      publishNote.textContent = Chip.t('importFail');
    }
  }

  function renderWorks() {
    var lang = Chip.getLang();
    var list = Chip.Works.list();
    worksListEl.innerHTML = '';
    if (!list.length) {
      var empty = document.createElement('div');
      empty.className = 'works-empty';
      empty.textContent = Chip.t('worksEmpty');
      worksListEl.appendChild(empty);
      return;
    }
    list.forEach(function (w) {
      var t = w.track;
      var date = new Date(w.updatedAt || w.createdAt || Date.now());
      var item = document.createElement('div');
      item.className = 'work-item';
      item.innerHTML =
        '<div class="wi-info">' +
          '<div class="wi-name">' + ((w.name && (w.name[lang] || w.name.zh)) || '—') + '</div>' +
          '<div class="wi-meta">' + t.bpm + ' BPM · ' + t.melody.length + Chip.t('bars') +
            ' · ' + date.toLocaleDateString() + '</div>' +
        '</div>' +
        '<button class="icon-btn wi-load">' + Chip.t('load') + '</button>' +
        '<button class="icon-btn wi-remove">' + Chip.t('remove') + '</button>';
      item.querySelector('.wi-load').addEventListener('click', function () {
        if (applyTrack(w.track)) {
          state.id = w.id;
          workNameInput.value = (w.name && (w.name[lang] || w.name.zh)) || '';
          closeModal();
          toast(Chip.t('importOk'));
        }
      });
      item.querySelector('.wi-remove').addEventListener('click', function () {
        if (!window.confirm(Chip.t('deleteConfirm'))) return;
        Chip.Works.remove(w.id);
        if (state.id === w.id) state.id = 'draft';
        renderWorks();
      });
      worksListEl.appendChild(item);
    });
  }

  function bindShareUI() {
    $('btnSave').addEventListener('click', saveWork);
    $('btnExport').addEventListener('click', function () { openModal('exportTitle', 'export'); });
    $('btnPublish').addEventListener('click', function () { openModal('publishTitle', 'publish'); });
    $('btnImport').addEventListener('click', function () { importFile.click(); });
    $('btnMyWorks').addEventListener('click', function () { openModal('worksTitle', 'works'); });
    $('modalClose').addEventListener('click', closeModal);
    modal.addEventListener('click', function (e) {
      if (e.target === modal) closeModal();
    });

    $('btnCopyPublish').addEventListener('click', function () {
      if (!publishUrlValue) return;
      Chip.Share.copyText(publishUrlValue, function (ok) {
        toast(ok ? Chip.t('copied') : Chip.t('importFail'));
      });
    });

    $('btnDownloadPublishQr').addEventListener('click', function () {
      if (!publishUrlValue) return;
      var img = Chip.Share.shareImage(publishUrlValue, workNameInput.value || 'Untitled');
      img.toBlob(function (blob) {
        if (blob) Chip.Share.downloadBlob(blob, Chip.Share.fileName(state) + '-publish-qr.png');
      }, 'image/png');
    });

    $('btnExportJson').addEventListener('click', function () {
      Chip.Share.exportJson(state);
    });

    if (publishAuthorInput) {
      publishAuthorInput.addEventListener('input', function () {
        Chip.Storage.set(Chip.Storage.KEYS.author, publishAuthorInput.value.trim());
        refreshPublish();
      });
    }

    importFile.addEventListener('change', function () {
      var f = importFile.files && importFile.files[0];
      if (!f) return;
      Chip.Share.importFile(f, function (res) {
        if (res.ok) {
          applyTrack(res.track);
          state.id = 'draft';
          toast(Chip.t('importOk'));
          if (!modal.hidden) closeModal();
        } else {
          toast(Chip.t('importFail'));
        }
        importFile.value = '';
      });
    });

    $('btnExportWav').addEventListener('click', function () {
      var btn = this;
      if (btn.disabled) return;
      btn.disabled = true;
      exportStatus.textContent = Chip.t('rendering');
      Chip.Share.exportWav(state, function (status) {
        if (status === 'done') {
          exportStatus.textContent = Chip.t('wavDone');
          toast(Chip.t('wavDone'));
        } else if (status === 'error') {
          exportStatus.textContent = Chip.t('wavError');
        }
      }).then(function () {
        btn.disabled = false;
      }, function () {
        btn.disabled = false;
        exportStatus.textContent = Chip.t('wavError');
      });
    });

    workNameInput.addEventListener('input', function () {
      var v = workNameInput.value;
      state.name = { zh: v, en: v };
      markDirty();
    });
  }

  /* ---------- 草稿 ---------- */
  function saveDraft() {
    try {
      Chip.Storage.setJSON(Chip.Storage.KEYS.draft, state);
    } catch (e) {}
  }

  function loadInitial() {
    var hash = location.hash || '';
    var m = /^#s=([A-Za-z0-9_-]+)$/.exec(hash);
    if (m) {
      try {
        var shared = Chip.Codec.decode(m[1]);
        if (applyTrack(shared)) {
          toast(Chip.t('shareLoaded'));
          return;
        }
      } catch (e) {}
    }
    var draft = Chip.Storage.getJSON(Chip.Storage.KEYS.draft, null);
    if (draft) {
      var res = Chip.Codec.validate(draft);
      if (res.ok) {
        applyTrack(res.track);
        if (draft.id && /^work-/.test(draft.id)) state.id = draft.id;
      }
    }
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

    /* 试试手气：音符与全部曲风参数一起随机 */
    $('btnLucky').addEventListener('click', function () {
      pushUndo();
      Chip.Generate.fillAll(state);
      grid.render();
      updateBarCount();
      syncPanel();
      if (engine.isPlaying()) restartPlayback();
    });

    btnClear.addEventListener('click', function () {
      if (!window.confirm(Chip.t('clearConfirm'))) return;
      pushUndo();
      state.melody = emptyBars(state.melody.length, 8);
      state.bass = emptyBars(state.bass.length, 4);
      state.drums = emptyDrums(state.melody.length);
      state.id = 'draft';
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
    if (!modal.hidden) {
      if (e.key === 'Escape') closeModal();
      return;
    }
    var tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    if (e.code === 'Space') {
      e.preventDefault();
      if (engine.isPlaying()) stopPlayback();
      else startPlayback();
      return;
    }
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
  bindShareUI();
  workNameInput.value = state.name[Chip.getLang()] || state.name.zh || '';
  loadInitial();
  workNameInput.value = state.name[Chip.getLang()] || state.name.zh || '';

  setInterval(function () {
    if (!dirty) return;
    dirty = false;
    saveDraft();
  }, 2000);

  window.addEventListener('beforeunload', function () {
    if (dirty) saveDraft();
  });
};

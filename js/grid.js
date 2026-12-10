/* 8-Bit Chiptune — 音序网格编辑器
 * 三轨视图（主旋律 8 步/小节、贝斯 4 步/小节、鼓 16 步/小节），
 * 支持音阶网格 / 自由半音卷帘、鼠标拖动绘制、触摸点击、右键删除。
 */
(function () {
  'use strict';
  var Chip = window.Chip;

  var container = null;
  var state = null;
  var handlers = {};
  var tab = 'lead';
  var view = 'scale';
  var cellsByCol = {};
  var lastCol = -1;
  var stroke = null;

  var DRUM_ROWS = [
    { voice: 'crash', label: 'CRASH' },
    { voice: 'hat', label: 'HAT' },
    { voice: 'snare', label: 'SNARE' },
    { voice: 'kick', label: 'KICK' }
  ];

  function stepsPerBar() {
    return tab === 'drums' ? 16 : (tab === 'bass' ? 4 : 8);
  }

  function scaleRows(root, mode, octave) {
    var iv = Chip.SCALES[mode] || Chip.SCALES.major;
    var n = iv.length;
    var base = Chip.noteToMidi(root + octave);
    var rows = [];
    for (var d = n * 2; d >= 0; d--) {
      var oct = Math.floor(d / n);
      var idx = d - oct * n;
      var midi = base + oct * 12 + iv[idx];
      rows.push({
        midi: midi,
        label: Chip.midiToNote(midi),
        isRoot: idx === 0
      });
    }
    return rows;
  }

  function chromaticRows(octave) {
    var base = Chip.noteToMidi(state.key.root + octave);
    var rows = [];
    for (var m = base + 24; m >= base; m--) {
      rows.push({
        midi: m,
        label: Chip.midiToNote(m),
        isRoot: m % 12 === base % 12
      });
    }
    return rows;
  }

  function rowsFor(which, v) {
    if (which === 'drums') {
      return DRUM_ROWS.map(function (r) {
        return { voice: r.voice, label: r.label, isRoot: false };
      });
    }
    var octave = which === 'bass' ? 2 : 4;
    if (v === 'scale') return scaleRows(state.key.root, state.key.mode, octave);
    return chromaticRows(octave);
  }

  function isOn(row, bar, step) {
    if (tab === 'drums') {
      var arr = state.drums[row.voice];
      var str = arr && arr[bar];
      return !!str && str.charAt(step) === 'x';
    }
    var notes = tab === 'bass' ? state.bass : state.melody;
    var note = notes[bar] && notes[bar][step];
    return !!note && Chip.noteToMidi(note) === row.midi;
  }

  function render() {
    var rows = rowsFor(tab, view);
    var spb = stepsPerBar();
    var bars = state.melody.length;
    var totalCols = bars * spb;
    var html = [];

    html.push('<div class="grid-table">');
    html.push('<div class="grid-head"><div class="grid-corner"></div>');
    html.push('<div class="grid-head-cells" style="grid-template-columns:repeat(' + totalCols + ',var(--cell-w))">');
    for (var b = 0; b < bars; b++) {
      html.push('<div class="bar-head" style="grid-column:span ' + spb + '">' + (b + 1) + '</div>');
    }
    html.push('</div></div>');

    for (var r = 0; r < rows.length; r++) {
      var row = rows[r];
      var labelCls = 'grid-label' + (row.isRoot ? ' root' : '') + (row.voice ? ' voice-' + row.voice : '');
      html.push('<div class="grid-row"><div class="' + labelCls + '">' + row.label + '</div>');
      html.push('<div class="grid-cells" style="grid-template-columns:repeat(' + totalCols + ',var(--cell-w))">');
      for (var bb = 0; bb < bars; bb++) {
        for (var s = 0; s < spb; s++) {
          var col = bb * spb + s;
          var on = isOn(row, bb, s);
          var cls = 'cell';
          if (on) cls += ' on';
          if (on && row.voice) cls += ' v-' + row.voice;
          if (s === 0) cls += ' strong';
          if (s === spb - 1) cls += ' bar-end';
          html.push('<div class="' + cls + '"' +
            ' data-bar="' + bb + '" data-step="' + s + '" data-col="' + col + '"' +
            (row.midi != null ? ' data-midi="' + row.midi + '"' : '') +
            (row.voice ? ' data-voice="' + row.voice + '"' : '') + '></div>');
        }
      }
      html.push('</div></div>');
    }
    html.push('</div>');

    container.innerHTML = html.join('');
    cacheCells();
    lastCol = -1;
  }

  function cacheCells() {
    cellsByCol = {};
    var all = container.querySelectorAll('.cell');
    for (var i = 0; i < all.length; i++) {
      var c = parseInt(all[i].getAttribute('data-col'), 10);
      (cellsByCol[c] || (cellsByCol[c] = [])).push(all[i]);
    }
  }

  function paintColumn(bar, step) {
    var col = bar * stepsPerBar() + step;
    var list = cellsByCol[col] || [];
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      var on;
      if (tab === 'drums') {
        var v = el.getAttribute('data-voice');
        var str = state.drums[v][bar];
        on = !!str && str.charAt(step) === 'x';
        el.classList.toggle('v-' + v, on);
      } else {
        var notes = tab === 'bass' ? state.bass : state.melody;
        var note = notes[bar][step];
        on = !!note && Chip.noteToMidi(note) === parseInt(el.getAttribute('data-midi'), 10);
      }
      el.classList.toggle('on', on);
    }
  }

  function setCell(el, on) {
    var bar = parseInt(el.getAttribute('data-bar'), 10);
    var step = parseInt(el.getAttribute('data-step'), 10);

    if (tab === 'drums') {
      var voice = el.getAttribute('data-voice');
      var arr = state.drums[voice];
      var str = arr[bar] || '................';
      var ch = on ? 'x' : '.';
      if (str.charAt(step) === ch) return false;
      arr[bar] = str.substring(0, step) + ch + str.substring(step + 1);
    } else {
      var notes = tab === 'bass' ? state.bass : state.melody;
      var midi = parseInt(el.getAttribute('data-midi'), 10);
      var cur = notes[bar][step];
      if (on) {
        if (cur && Chip.noteToMidi(cur) === midi) return false;
        notes[bar][step] = Chip.midiToNote(midi);
      } else {
        if (!cur) return false;
        notes[bar][step] = null;
      }
    }
    paintColumn(bar, step);
    return true;
  }

  function cellFromEvent(e) {
    var t = e.target;
    return t && t.closest ? t.closest('.cell') : null;
  }

  function onPointerDown(e) {
    if (e.pointerType === 'touch') {
      stroke = { touch: true, x: e.clientX, y: e.clientY };
      return;
    }
    if (e.button !== 0) return;
    var el = cellFromEvent(e);
    if (!el) return;
    e.preventDefault();
    var erase = el.classList.contains('on');
    stroke = { erase: erase, changed: false, last: el };
    if (handlers.onEditStart) handlers.onEditStart();
    if (setCell(el, !erase)) stroke.changed = true;
    if (container.setPointerCapture) {
      try { container.setPointerCapture(e.pointerId); } catch (err) {}
    }
  }

  function onPointerMove(e) {
    if (!stroke || stroke.touch) return;
    if (!(e.buttons & 1)) return;
    var el = document.elementFromPoint(e.clientX, e.clientY);
    var cell = el && el.closest ? el.closest('.cell') : null;
    if (!cell || cell === stroke.last) return;
    stroke.last = cell;
    if (setCell(cell, !stroke.erase)) stroke.changed = true;
  }

  function onPointerUp() {
    if (!stroke || stroke.touch) return;
    if (stroke.changed && handlers.onEditEnd) handlers.onEditEnd();
    stroke = null;
  }

  function onClick(e) {
    var el = cellFromEvent(e);
    if (!el || !stroke || !stroke.touch) return;
    var moved = Math.abs(e.clientX - stroke.x) > 8 || Math.abs(e.clientY - stroke.y) > 8;
    stroke = null;
    if (moved) return;
    if (handlers.onEditStart) handlers.onEditStart();
    var erase = el.classList.contains('on');
    setCell(el, !erase);
    if (handlers.onEditEnd) handlers.onEditEnd();
  }

  function onContextMenu(e) {
    var el = cellFromEvent(e);
    if (!el) return;
    e.preventDefault();
    if (handlers.onEditStart) handlers.onEditStart();
    setCell(el, false);
    if (handlers.onEditEnd) handlers.onEditEnd();
  }

  function init(opts) {
    container = opts.container;
    state = opts.state;
    handlers = opts;
    container.addEventListener('pointerdown', onPointerDown);
    container.addEventListener('pointermove', onPointerMove);
    container.addEventListener('pointerup', onPointerUp);
    container.addEventListener('pointercancel', onPointerUp);
    container.addEventListener('click', onClick);
    container.addEventListener('contextmenu', onContextMenu);
    render();
  }

  function setTab(t) {
    tab = t;
    render();
  }

  function setView(v) {
    view = v;
    render();
  }

  /* 切换到音阶视图后，把所有音符吸附到可见音阶音 */
  function snapAll() {
    ['lead', 'bass'].forEach(function (which) {
      var rows = rowsFor(which, view);
      var midis = rows.map(function (r) { return r.midi; });
      var notes = which === 'bass' ? state.bass : state.melody;
      for (var b = 0; b < notes.length; b++) {
        for (var s = 0; s < notes[b].length; s++) {
          var n = notes[b][s];
          if (!n) continue;
          var m = Chip.noteToMidi(n);
          var best = midis[0];
          var bd = Infinity;
          for (var i = 0; i < midis.length; i++) {
            var d = Math.abs(midis[i] - m);
            if (d < bd) { bd = d; best = midis[i]; }
          }
          notes[b][s] = Chip.midiToNote(best);
        }
      }
    });
    render();
  }

  function highlightCol(col) {
    if (col === lastCol) return;
    var prev = lastCol;
    lastCol = col;
    if (prev >= 0 && cellsByCol[prev]) {
      for (var i = 0; i < cellsByCol[prev].length; i++) cellsByCol[prev][i].classList.remove('cur');
    }
    if (col >= 0 && cellsByCol[col]) {
      for (var j = 0; j < cellsByCol[col].length; j++) cellsByCol[col][j].classList.add('cur');
    }
  }

  Chip.GridEditor = {
    init: init,
    render: render,
    setTab: setTab,
    setView: setView,
    getTab: function () { return tab; },
    getView: function () { return view; },
    getStepsPerBar: stepsPerBar,
    snapAll: snapAll,
    highlightCol: highlightCol
  };
})();

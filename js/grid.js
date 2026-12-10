/* 8-Bit Chiptune — 音序网格编辑器（纵向时间轴）
 * 行 = 时间步（自上而下），列 = 音高或鼓声部。
 * 主旋律 8 步/小节、贝斯 4 步/小节、鼓 16 步/小节（4 列声部）。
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
  var cellsByRow = {};
  var rowEls = [];
  var lastRow = -1;
  var stroke = null;

  var DRUM_COLS = [
    { voice: 'crash', label: 'CRASH' },
    { voice: 'hat', label: 'HAT' },
    { voice: 'snare', label: 'SNARE' },
    { voice: 'kick', label: 'KICK' }
  ];

  function stepsPerBar() {
    return tab === 'drums' ? 16 : (tab === 'bass' ? 4 : 8);
  }

  function scaleCols(root, mode, octave) {
    var iv = Chip.SCALES[mode] || Chip.SCALES.major;
    var n = iv.length;
    var base = Chip.noteToMidi(root + octave);
    var cols = [];
    /* 低音在左、高音在右 */
    for (var d = 0; d <= n * 2; d++) {
      var oct = Math.floor(d / n);
      var idx = d - oct * n;
      var midi = base + oct * 12 + iv[idx];
      cols.push({
        midi: midi,
        label: Chip.midiToNote(midi),
        isRoot: idx === 0
      });
    }
    return cols;
  }

  function chromaticCols(octave) {
    var base = Chip.noteToMidi(state.key.root + octave);
    var cols = [];
    for (var m = base; m <= base + 24; m++) {
      cols.push({
        midi: m,
        label: Chip.midiToNote(m),
        isRoot: m % 12 === base % 12
      });
    }
    return cols;
  }

  function colsFor(which, v) {
    if (which === 'drums') {
      return DRUM_COLS.map(function (c) {
        return { voice: c.voice, label: c.label, isRoot: false };
      });
    }
    var octave = which === 'bass' ? 2 : 4;
    if (v === 'scale') return scaleCols(state.key.root, state.key.mode, octave);
    return chromaticCols(octave);
  }

  function isOn(colDef, bar, step) {
    if (tab === 'drums') {
      var arr = state.drums[colDef.voice];
      var str = arr && arr[bar];
      return !!str && str.charAt(step) === 'x';
    }
    var notes = tab === 'bass' ? state.bass : state.melody;
    var note = notes[bar] && notes[bar][step];
    return !!note && Chip.noteToMidi(note) === colDef.midi;
  }

  function render() {
    var cols = colsFor(tab, view);
    var spb = stepsPerBar();
    var bars = state.melody.length;
    var isDrums = tab === 'drums';
    var html = [];

    container.classList.toggle('drums', isDrums);
    container.style.setProperty('--cols', String(cols.length));
    container.style.setProperty('--col-min', isDrums ? '76px' : '28px');
    container.style.setProperty('--col-max', isDrums ? '150px' : '1fr');

    html.push('<div class="grid-table">');

    /* 表头：音高 / 鼓声部标签（sticky top） */
    html.push('<div class="grid-head"><div class="grid-corner"></div>');
    html.push('<div class="grid-head-cells">');
    for (var c = 0; c < cols.length; c++) {
      var col = cols[c];
      var headCls = 'pitch-head' + (col.isRoot ? ' root' : '') + (col.voice ? ' voice-' + col.voice : '');
      html.push('<div class="' + headCls + '">' + col.label + '</div>');
    }
    html.push('</div></div>');

    /* 时间行：每小节 spb 行 */
    for (var b = 0; b < bars; b++) {
      for (var s = 0; s < spb; s++) {
        var rowIndex = b * spb + s;
        var rowCls = 'grid-row';
        if (s === 0) rowCls += ' bar-start';
        if (s === spb - 1) rowCls += ' bar-last';
        html.push('<div class="' + rowCls + '" data-row="' + rowIndex + '">');
        html.push('<div class="grid-label">' + (b + 1) + '.' + (s + 1) + '</div>');
        html.push('<div class="grid-cells">');
        for (var c2 = 0; c2 < cols.length; c2++) {
          var colDef = cols[c2];
          var on = isOn(colDef, b, s);
          var cls = 'cell';
          if (on) cls += ' on';
          if (on && colDef.voice) cls += ' v-' + colDef.voice;
          if (s === 0) cls += ' strong';
          html.push('<div class="' + cls + '"' +
            ' data-bar="' + b + '" data-step="' + s + '" data-row="' + rowIndex + '"' +
            (colDef.midi != null ? ' data-midi="' + colDef.midi + '"' : '') +
            (colDef.voice ? ' data-voice="' + colDef.voice + '"' : '') + '></div>');
        }
        html.push('</div></div>');
      }
    }

    html.push('</div>');
    container.innerHTML = html.join('');
    cacheCells();
    lastRow = -1;
  }

  function cacheCells() {
    cellsByRow = {};
    var all = container.querySelectorAll('.cell');
    for (var i = 0; i < all.length; i++) {
      var r = parseInt(all[i].getAttribute('data-row'), 10);
      (cellsByRow[r] || (cellsByRow[r] = [])).push(all[i]);
    }
    rowEls = [];
    var rows = container.querySelectorAll('.grid-row');
    for (var j = 0; j < rows.length; j++) {
      rowEls[parseInt(rows[j].getAttribute('data-row'), 10)] = rows[j];
    }
  }

  /* 更新某一时间行的所有格子（单音轨道一行只应有一个音） */
  function paintRow(row) {
    var list = cellsByRow[row] || [];
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      var bar = parseInt(el.getAttribute('data-bar'), 10);
      var step = parseInt(el.getAttribute('data-step'), 10);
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
    var row = parseInt(el.getAttribute('data-row'), 10);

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
    paintRow(row);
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
      var cols = colsFor(which, view);
      var midis = cols.map(function (c) { return c.midi; });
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

  /* 播放头：高亮当前时间行，并在不可见时纵向滚动跟随 */
  function highlightRow(row) {
    if (row === lastRow) return;
    var prev = lastRow;
    lastRow = row;
    if (prev >= 0 && rowEls[prev]) rowEls[prev].classList.remove('playing');
    if (row >= 0 && rowEls[row]) {
      rowEls[row].classList.add('playing');
      var cr = container.getBoundingClientRect();
      var er = rowEls[row].getBoundingClientRect();
      var headH = 24;
      if (er.top < cr.top + headH || er.bottom > cr.bottom) {
        container.scrollTop += (er.top - cr.top) - (cr.height - headH) / 2;
      }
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
    highlightRow: highlightRow
  };
})();

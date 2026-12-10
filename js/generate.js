/* 8-Bit Chiptune — 随机灵感生成
 * 按当前调性、速度与鼓密度生成一段可编辑的旋律 + 贝斯 + 鼓。
 */
(function () {
  'use strict';
  var Chip = (window.Chip = window.Chip || {});

  var RHYTHMS = {
    slow: [
      [1, 0, 0, 1, 0, 0, 1, 0],
      [1, 0, 0, 0, 1, 0, 1, 0],
      [1, 0, 0, 1, 0, 0, 1, 1]
    ],
    mid: [
      [1, 0, 1, 1, 0, 1, 1, 0],
      [1, 0, 1, 0, 1, 1, 0, 1],
      [1, 1, 0, 1, 0, 1, 1, 0],
      [1, 0, 0, 1, 1, 0, 1, 1]
    ],
    fast: [
      [1, 1, 1, 1, 1, 1, 1, 1],
      [1, 0, 1, 1, 1, 0, 1, 1],
      [1, 1, 0, 1, 1, 1, 0, 1],
      [1, 1, 1, 0, 1, 1, 1, 1]
    ]
  };

  function randInt(n) { return Math.floor(Math.random() * n); }
  function pick(arr) { return arr[randInt(arr.length)]; }

  function scaleMidi(root, mode, degree, octave) {
    var iv = Chip.SCALES[mode] || Chip.SCALES.major;
    var n = iv.length;
    var oct = Math.floor(degree / n);
    var idx = degree - oct * n;
    return Chip.noteToMidi(root + octave) + oct * 12 + iv[idx];
  }

  function clampRange(midi, lo, hi) {
    while (midi > hi) midi -= 12;
    while (midi < lo) midi += 12;
    return midi;
  }

  function randomDrums(bars, bpm) {
    var dense = bpm >= 150;
    var out = { kick: [], snare: [], hat: [], crash: [] };
    for (var b = 0; b < bars; b++) {
      var k = '';
      var sn = '';
      var h = '';
      var c = '';
      var fill = b % 8 === 7;
      for (var s = 0; s < 16; s++) {
        k += (s === 0 || s === 8 || (dense && s % 4 === 0 && Math.random() < 0.35)) ? 'x' : '.';
        sn += (s === 4 || s === 12 || (fill && s >= 12 && s % 2 === 0)) ? 'x' : '.';
        h += dense ? 'x' : (s % 2 === 0 ? 'x' : '.');
        c += (b % 8 === 0 && s === 0) ? 'x' : '.';
      }
      out.kick.push(k);
      out.snare.push(sn);
      out.hat.push(h);
      out.crash.push(c);
    }
    return out;
  }

  function fill(state) {
    var bars = state.melody.length;
    var prog = [0, pick([3, 4, 5]), pick([2, 3, 6]), pick([4, 5, 6])];
    var n = Chip.SCALES[state.key.mode].length;
    var rhythms = state.bpm >= 150 ? RHYTHMS.fast : (state.bpm >= 100 ? RHYTHMS.mid : RHYTHMS.slow);
    var rhythmA = pick(rhythms);
    var rhythmB = pick(rhythms);

    var melody = [];
    var bass = [];
    var prevDeg = 0;

    for (var b = 0; b < bars; b++) {
      var chord = prog[b % prog.length];
      var rhythm = b % 2 === 0 ? rhythmA : rhythmB;
      var bar = [];

      for (var s = 0; s < 8; s++) {
        if (!rhythm[s]) {
          bar.push(null);
          continue;
        }
        var deg;
        if (s === 0) {
          deg = chord;
        } else if (Math.random() < 0.6) {
          deg = prevDeg + pick([-1, 1]);
        } else {
          deg = chord + pick([0, 2, 4, 1, -1]);
        }
        if (Math.abs(deg - prevDeg) > 4) {
          deg = prevDeg + (deg > prevDeg ? 2 : -2);
        }
        var midi = clampRange(scaleMidi(state.key.root, state.key.mode, deg, 4), 55, 84);
        bar.push(Chip.midiToNote(midi));
        prevDeg = deg;
      }
      melody.push(bar);

      var pattern = b % 4 < 2 ? [0, 0, 4, 0] : [0, 4, 0, n];
      var bassBar = pattern.map(function (d) {
        return Chip.midiToNote(clampRange(
          scaleMidi(state.key.root, state.key.mode, chord + d, 2), 36, 55
        ));
      });
      bass.push(bassBar);
    }

    state.melody = melody;
    state.bass = bass;
    state.drums = randomDrums(bars, state.bpm);
  }

  Chip.Generate = { fill: fill };
})();

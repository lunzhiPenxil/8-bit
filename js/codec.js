/* 8-Bit Chiptune — 曲目编解码
 * - validate：JSON 导入 / 分享解码后的统一校验与规范化
 * - encode / decode：把曲目压缩为 URL 安全的 base64url 负载
 */
(function () {
  'use strict';
  var Chip = (window.Chip = window.Chip || {});

  var FORMAT = '8bit-chiptune';
  var FORMAT_VERSION = 1;
  var PAYLOAD_VERSION = 1;
  var MAX_BARS = 32;
  var MODES = ['major', 'minor', 'dorian', 'pentatonic', 'minorPentatonic'];
  var WAVES = ['square', 'sawtooth', 'triangle', 'sine'];
  var NOTE_RE = /^[A-G](#|b)?-?\d$/;

  function clampNum(v, lo, hi, fallback) {
    var n = Number(v);
    if (!isFinite(n)) return fallback;
    return Math.max(lo, Math.min(hi, n));
  }

  function padSteps(arr, steps) {
    var out = [];
    for (var i = 0; i < steps; i++) {
      var v = arr && arr[i];
      out.push(typeof v === 'string' && NOTE_RE.test(v) ? v : null);
    }
    return out;
  }

  function normalizeDrums(input, bars) {
    var out = { kick: [], snare: [], hat: [], crash: [] };
    var preset = Chip.DRUM_PRESETS.basic;
    var voices = ['kick', 'snare', 'hat', 'crash'];
    var valid = input && typeof input === 'object' &&
      Array.isArray(input.kick) && Array.isArray(input.snare) &&
      Array.isArray(input.hat) && Array.isArray(input.crash);

    for (var v = 0; v < voices.length; v++) {
      var voice = voices[v];
      for (var b = 0; b < bars; b++) {
        var str = valid && typeof input[voice][b] === 'string' ? input[voice][b] : (valid ? '' : preset[voice]);
        var clean = '';
        for (var s = 0; s < 16; s++) clean += str.charAt(s) === 'x' ? 'x' : '.';
        out[voice].push(clean);
      }
    }
    return out;
  }

  function validateTrack(input) {
    var obj = input;
    if (obj && obj.format === FORMAT) obj = obj.track;
    if (!obj || typeof obj !== 'object') return { ok: false, error: 'invalid' };
    if (!Array.isArray(obj.melody) || !obj.melody.length) return { ok: false, error: 'missing melody' };

    var bars = Math.min(MAX_BARS, obj.melody.length);
    var melody = [];
    var bass = [];
    for (var b = 0; b < bars; b++) {
      melody.push(padSteps(obj.melody[b], 8));
      bass.push(padSteps(obj.bass && obj.bass[b], 4));
    }

    var key = obj.key && typeof obj.key === 'object' ? obj.key : {};
    var name = obj.name && typeof obj.name === 'object' ? obj.name : {};

    var track = {
      id: typeof obj.id === 'string' && obj.id ? obj.id.slice(0, 60) : 'imported',
      series: 'custom',
      name: {
        zh: String(name.zh || '导入作品').slice(0, 40),
        en: String(name.en || 'Imported Track').slice(0, 40)
      },
      bpm: Math.round(clampNum(obj.bpm, 60, 200, 120)),
      key: {
        root: Chip.ROOTS.indexOf(key.root) >= 0 ? key.root : 'C',
        mode: MODES.indexOf(key.mode) >= 0 ? key.mode : 'minor'
      },
      melody: melody,
      bass: bass,
      drums: normalizeDrums(obj.drums, bars),
      leadVol: clampNum(obj.leadVol, 0, 0.3, 0.08),
      bassVol: clampNum(obj.bassVol, 0, 0.4, 0.22),
      drumVol: clampNum(obj.drumVol, 0, 1, 1),
      noteLen: clampNum(obj.noteLen, 0.5, 1.9, 0.92),
      octave: Math.round(clampNum(obj.octave, -1, 1, 0)),
      swing: clampNum(obj.swing, 0, 0.5, 0),
      cutoff: clampNum(obj.cutoff, 0, 1, 1),
      echo: clampNum(obj.echo, 0, 1, 0),
      reverb: clampNum(obj.reverb, 0, 1, 0),
      leadWave: WAVES.indexOf(obj.leadWave) >= 0 ? obj.leadWave : 'square',
      bassWave: WAVES.indexOf(obj.bassWave) >= 0 ? obj.bassWave : 'triangle'
    };
    return { ok: true, track: track };
  }

  /* ---------- 位流 ---------- */
  function BitWriter() {
    this.bytes = [];
    this.cur = 0;
    this.nbits = 0;
  }
  BitWriter.prototype.write = function (value, count) {
    for (var i = count - 1; i >= 0; i--) {
      this.cur = (this.cur << 1) | ((value >> i) & 1);
      this.nbits++;
      if (this.nbits === 8) {
        this.bytes.push(this.cur & 0xff);
        this.cur = 0;
        this.nbits = 0;
      }
    }
  };
  BitWriter.prototype.finish = function () {
    if (this.nbits > 0) {
      this.bytes.push((this.cur << (8 - this.nbits)) & 0xff);
      this.cur = 0;
      this.nbits = 0;
    }
    return this.bytes;
  };

  function BitReader(bytes) {
    this.bytes = bytes;
    this.pos = 0;
  }
  BitReader.prototype.read = function (count) {
    var value = 0;
    for (var i = 0; i < count; i++) {
      var byteIndex = this.pos >> 3;
      if (byteIndex >= this.bytes.length) throw new Error('eof');
      var bit = (this.bytes[byteIndex] >> (7 - (this.pos & 7))) & 1;
      value = (value << 1) | bit;
      this.pos++;
    }
    return value;
  };

  function toBase64Url(bytes) {
    var bin = '';
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function fromBase64Url(str) {
    var s = String(str).replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    var bin = atob(s);
    var bytes = [];
    for (var i = 0; i < bin.length; i++) bytes.push(bin.charCodeAt(i));
    return bytes;
  }

  function noteCode(note) {
    if (!note) return 0;
    var midi = Chip.noteToMidi(note);
    if (midi == null) return 0;
    var code = midi - 31;
    if (code < 1) code = 1;
    if (code > 63) code = 63;
    return code;
  }

  function encode(track) {
    var data = validateTrack(track);
    if (!data.ok) return null;
    var t = data.track;
    var bars = t.melody.length;
    var w = new BitWriter();

    w.write(PAYLOAD_VERSION, 8);
    w.write(bars, 8);
    w.write(Math.round(t.bpm - 60), 8);
    w.write(Chip.ROOTS.indexOf(t.key.root), 4);
    w.write(MODES.indexOf(t.key.mode), 3);
    w.write(WAVES.indexOf(t.leadWave), 2);
    w.write(WAVES.indexOf(t.bassWave), 2);
    w.write(Math.round(t.noteLen * 100 - 50), 8);
    w.write(t.octave + 1, 2);
    w.write(Math.round(t.swing * 100), 6);
    w.write(Math.round(t.cutoff * 100), 7);
    w.write(Math.round(t.echo * 100), 7);
    w.write(Math.round(t.reverb * 100), 7);
    w.write(Math.round(t.leadVol * 100), 5);
    w.write(Math.round(t.bassVol * 100), 6);
    w.write(Math.round(t.drumVol * 100), 7);

    var b, s;
    for (b = 0; b < bars; b++) {
      for (s = 0; s < 8; s++) w.write(noteCode(t.melody[b][s]), 6);
    }
    for (b = 0; b < bars; b++) {
      for (s = 0; s < 4; s++) w.write(noteCode(t.bass[b][s]), 6);
    }
    for (b = 0; b < bars; b++) {
      var voices = ['kick', 'snare', 'hat', 'crash'];
      for (var v = 0; v < 4; v++) {
        var str = t.drums[voices[v]][b];
        for (s = 0; s < 16; s++) w.write(str.charAt(s) === 'x' ? 1 : 0, 1);
      }
    }

    return toBase64Url(w.finish());
  }

  function decode(payload) {
    var r = new BitReader(fromBase64Url(payload));
    if (r.read(8) !== PAYLOAD_VERSION) throw new Error('version');
    var bars = r.read(8);
    if (bars < 1 || bars > MAX_BARS) throw new Error('bars');

    var bpm = r.read(8) + 60;
    var root = Chip.ROOTS[r.read(4)];
    var mode = MODES[r.read(3)];
    var leadWave = WAVES[r.read(2)];
    var bassWave = WAVES[r.read(2)];
    var noteLen = (r.read(8) + 50) / 100;
    var octave = r.read(2) - 1;
    var swing = r.read(6) / 100;
    var cutoff = r.read(7) / 100;
    var echo = r.read(7) / 100;
    var reverb = r.read(7) / 100;
    var leadVol = r.read(5) / 100;
    var bassVol = r.read(6) / 100;
    var drumVol = r.read(7) / 100;

    function readNote() {
      var code = r.read(6);
      return code === 0 ? null : Chip.midiToNote(code + 31);
    }

    var melody = [];
    var bass = [];
    var b, s;
    for (b = 0; b < bars; b++) {
      var bar = [];
      for (s = 0; s < 8; s++) bar.push(readNote());
      melody.push(bar);
    }
    for (b = 0; b < bars; b++) {
      var bb = [];
      for (s = 0; s < 4; s++) bb.push(readNote());
      bass.push(bb);
    }

    var drums = { kick: [], snare: [], hat: [], crash: [] };
    var voices = ['kick', 'snare', 'hat', 'crash'];
    for (b = 0; b < bars; b++) {
      for (var v = 0; v < 4; v++) {
        var str = '';
        for (s = 0; s < 16; s++) str += r.read(1) ? 'x' : '.';
        drums[voices[v]].push(str);
      }
    }

    if (!root || !mode) throw new Error('key');

    return {
      id: 'shared',
      series: 'custom',
      name: { zh: '分享作品', en: 'Shared Track' },
      bpm: bpm,
      key: { root: root, mode: mode },
      melody: melody,
      bass: bass,
      drums: drums,
      leadVol: leadVol,
      bassVol: bassVol,
      drumVol: drumVol,
      noteLen: noteLen,
      octave: octave,
      swing: swing,
      cutoff: cutoff,
      echo: echo,
      reverb: reverb,
      leadWave: leadWave,
      bassWave: bassWave
    };
  }

  Chip.Codec = {
    FORMAT: FORMAT,
    VERSION: FORMAT_VERSION,
    validate: validateTrack,
    encode: encode,
    decode: decode
  };
})();

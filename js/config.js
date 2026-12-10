/* 8-Bit Chiptune — 全局配置与音乐常量
 * 挂载到 window.Chip，供各页面脚本共享。
 * 加载顺序：config.js 最先行。
 */
(function () {
  'use strict';
  var Chip = (window.Chip = window.Chip || {});

  Chip.VERSION = '2.0.0-dev';

  /* ---------- 音高频率表（C2–E6，与 v1 完全一致） ---------- */
  Chip.F = {
    "C2":65.41,"C#2":69.3,"D2":73.42,"D#2":77.78,"E2":82.41,"F2":87.31,
    "F#2":92.5,"G2":98,"G#2":103.83,"A2":110,"Bb2":116.54,"B2":123.47,
    "C3":130.81,"C#3":138.59,"D3":146.83,"D#3":155.56,"E3":164.81,"F3":174.61,
    "F#3":185,"G3":196,"G#3":207.65,"A3":220,"Bb3":233.08,"B3":246.94,
    "C4":261.63,"C#4":277.18,"D4":293.66,"D#4":311.13,"E4":329.63,"F4":349.23,
    "F#4":369.99,"G4":392,"G#4":415.3,"A4":440,"Bb4":466.16,"B4":493.88,
    "C5":523.25,"C#5":554.37,"D5":587.33,"D#5":622.25,"E5":659.25,"F5":698.46,
    "F#5":739.99,"G5":783.99,"G#5":830.61,"A5":880,"Bb5":932.33,"B5":987.77,
    "C6":1046.5,"C#6":1108.73,"D6":1174.66,"D#6":1244.51,"E6":1318.51
  };

  /* 音名（与 F 表命名一致：降号用 b） */
  Chip.NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];
  Chip.ROOTS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];

  /* ---------- 音名 ⇄ MIDI ⇄ 频率 ---------- */
  Chip.noteToMidi = function (note) {
    var m = /^([A-G])(#|b)?(-?\d+)$/.exec(note || '');
    if (!m) return null;
    var semis = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]];
    if (m[2] === '#') semis += 1;
    else if (m[2] === 'b') semis -= 1;
    return semis + (parseInt(m[3], 10) + 1) * 12;
  };

  Chip.midiToNote = function (midi) {
    var n = ((midi % 12) + 12) % 12;
    var oct = Math.floor(midi / 12) - 1;
    return Chip.NOTES[n] + oct;
  };

  Chip.freqOf = function (note) {
    if (Chip.F[note]) return Chip.F[note];
    var midi = Chip.noteToMidi(note);
    return midi == null ? null : 440 * Math.pow(2, (midi - 69) / 12);
  };

  Chip.transpose = function (note, semitones) {
    var midi = Chip.noteToMidi(note);
    return midi == null ? null : Chip.midiToNote(midi + (semitones || 0));
  };

  /* ---------- 音阶（相对根音的半音数） ---------- */
  Chip.SCALES = {
    major: [0, 2, 4, 5, 7, 9, 11],
    minor: [0, 2, 3, 5, 7, 8, 10],
    dorian: [0, 2, 3, 5, 7, 9, 10],
    pentatonic: [0, 2, 4, 7, 9],
    minorPentatonic: [0, 3, 5, 7, 10]
  };

  Chip.SCALE_LABELS = {
    major: { zh: '大调', en: 'Major' },
    minor: { zh: '小调', en: 'Minor' },
    dorian: { zh: '多利亚', en: 'Dorian' },
    pentatonic: { zh: '五声', en: 'Pentatonic' },
    minorPentatonic: { zh: '小调五声', en: 'Minor Pentatonic' }
  };

  /* ---------- 波形 ---------- */
  Chip.WAVES = ['square', 'sawtooth', 'triangle', 'sine'];
  Chip.WAVE_LABELS = {
    square: { zh: '方波', en: 'Square' },
    sawtooth: { zh: '锯齿', en: 'Saw' },
    triangle: { zh: '三角', en: 'Triangle' },
    sine: { zh: '正弦', en: 'Sine' }
  };

  /* ---------- 鼓预设（16 步/小节，'x' = 击打）
   * 与 v1 的 basic / half / rush 逐一对应：
   *   basic: kick 0/8, snare 4/12, hat 每八分
   *   half : kick 0/8, snare 4/12, hat 每四分
   *   rush : kick 0/4/8/12, snare 4/12, hat 每十六分
   * 预设的加花（每 8 小节）与末小节镲片由引擎在调度层追加。
   */
  Chip.DRUM_PRESETS = {
    basic: {
      kick: 'x.......x.......',
      snare: '....x.......x...',
      hat: 'x.x.x.x.x.x.x.x.',
      crash: '................'
    },
    half: {
      kick: 'x.......x.......',
      snare: '....x.......x...',
      hat: 'x...x...x...x...',
      crash: '................'
    },
    rush: {
      kick: 'x...x...x...x...',
      snare: '....x.......x...',
      hat: 'xxxxxxxxxxxxxxxx',
      crash: '................'
    },
    none: {
      kick: '................',
      snare: '................',
      hat: '................',
      crash: '................'
    }
  };

  Chip.DRUM_VOICES = ['kick', 'snare', 'hat', 'crash'];

  /* ---------- 曲风默认值（用户作品缺省时使用） ---------- */
  Chip.DEFAULTS = {
    leadWave: 'square',
    bassWave: 'triangle',
    leadVol: 0.08,
    bassVol: 0.22,
    drumVol: 1,
    noteLen: 0.92,
    octave: 0,
    swing: 0,
    cutoff: 1,
    echo: 0,
    reverb: 0
  };

  /* 读取曲目参数，缺省回落到默认值 */
  Chip.trackValue = function (track, key) {
    var v = track[key];
    return v == null ? Chip.DEFAULTS[key] : v;
  };
})();

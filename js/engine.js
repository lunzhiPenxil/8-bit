/* 8-Bit Chiptune — 音频引擎
 * 纯 Web Audio 合成：方波/锯齿/三角/正弦主音 + 贝斯 + 鼓组。
 * 支持实时循环播放（lookahead 预排）与离线渲染（WAV 导出用）。
 *
 * API:
 *   Chip.Engine.init()                    -> AudioContext
 *   Chip.Engine.play(track, options)      options: { autoNext, onAutoNext }
 *   Chip.Engine.stop()
 *   Chip.Engine.setVolume(v) / getVolume()
 *   Chip.Engine.setAutoNext(on)
 *   Chip.Engine.getState()                { playing, track, loopStartTime, playCount, currentTime, autoNext }
 *   Chip.Engine.getSpectrum()             -> 复用的 Uint8Array
 *   Chip.Engine.renderOffline(track, {rounds}) -> Promise<AudioBuffer>
 */
(function () {
  'use strict';
  var Chip = (window.Chip = window.Chip || {});

  var ctx = null;
  var master = null;
  var analyser = null;
  var noiseBuffer = null;
  var spectrumBuf = null;

  var currentGraph = null;
  var currentTrack = null;
  var playing = false;
  var autoNext = false;
  var autoNextCallback = null;
  var schedulerId = null;
  var switchTimer = null;
  var generation = 0;
  var loopStartTime = 0;
  var barPtr = 0;
  var playCount = 0;
  var volume = 0.6;

  var ROUNDS_BEFORE_SWITCH = 1;
  var LOOKAHEAD = 1.2;
  var SCHEDULER_INTERVAL = 100;

  /* ---------- 基础节点 ---------- */
  function buildNoise(c) {
    var len = Math.floor(c.sampleRate * 1.5);
    var buf = c.createBuffer(1, len, c.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  function buildImpulse(c) {
    var seconds = 1.4;
    var len = Math.floor(c.sampleRate * seconds);
    var buf = c.createBuffer(2, len, c.sampleRate);
    for (var ch = 0; ch < 2; ch++) {
      var d = buf.getChannelData(ch);
      for (var i = 0; i < len; i++) {
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
      }
    }
    return buf;
  }

  function init() {
    if (ctx) return ctx;
    var AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = volume;
    analyser = ctx.createAnalyser();
    analyser.fftSize = 128;
    spectrumBuf = new Uint8Array(analyser.frequencyBinCount);
    master.connect(analyser);
    analyser.connect(ctx.destination);
    noiseBuffer = buildNoise(ctx);
    return ctx;
  }

  /* 每轨效果链：out → [lowpass] → dry + delaySend + reverbSend → dest
   * 默认 cutoff=1 / echo=0 / reverb=0 时与 v1 完全一致（仅 out → dest）。
   */
  function createGraph(c, noise, track, dest) {
    var out = c.createGain();
    var head = out;

    var cutoff = Chip.trackValue(track, 'cutoff');
    if (cutoff < 0.999) {
      var filter = c.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 300 + cutoff * 19700;
      filter.Q.value = 0.7;
      head.connect(filter);
      head = filter;
    }
    head.connect(dest);

    var echo = Chip.trackValue(track, 'echo');
    if (echo > 0) {
      var delay = c.createDelay(1.5);
      delay.delayTime.value = (60 / track.bpm) * 0.75;
      var feedback = c.createGain();
      feedback.gain.value = 0.3;
      var echoWet = c.createGain();
      echoWet.gain.value = echo;
      head.connect(delay);
      delay.connect(feedback);
      feedback.connect(delay);
      delay.connect(echoWet);
      echoWet.connect(dest);
    }

    var reverb = Chip.trackValue(track, 'reverb');
    if (reverb > 0) {
      var conv = c.createConvolver();
      conv.buffer = buildImpulse(c);
      var revWet = c.createGain();
      revWet.gain.value = reverb;
      head.connect(conv);
      conv.connect(revWet);
      revWet.connect(dest);
    }

    return out;
  }

  /* ---------- 合成器 ---------- */
  function playNote(c, freq, t, dur, type, vol, out) {
    var osc = c.createOscillator();
    var g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.004);
    g.gain.setValueAtTime(vol, t + dur * 0.62);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(out);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function kick(c, t, out, mult) {
    var m = mult == null ? 1 : mult;
    var osc = c.createOscillator();
    var g = c.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.11);
    g.gain.setValueAtTime(0.9 * m, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(g).connect(out);
    osc.start(t);
    osc.stop(t + 0.2);
  }

  function snare(c, noise, t, out, vol, mult) {
    var m = mult == null ? 1 : mult;
    vol = (vol == null ? 0.32 : vol) * m;
    var src = c.createBufferSource();
    src.buffer = noise;
    var hp = c.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1200;
    var g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    src.connect(hp).connect(g).connect(out);
    src.start(t);
    src.stop(t + 0.14);
  }

  function hat(c, noise, t, out, mult) {
    var m = mult == null ? 1 : mult;
    var src = c.createBufferSource();
    src.buffer = noise;
    var hp = c.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 7500;
    var g = c.createGain();
    g.gain.setValueAtTime(0.085 * m, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
    src.connect(hp).connect(g).connect(out);
    src.start(t);
    src.stop(t + 0.06);
  }

  function crash(c, noise, t, out, mult) {
    var m = mult == null ? 1 : mult;
    var src = c.createBufferSource();
    src.buffer = noise;
    var hp = c.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 4000;
    var g = c.createGain();
    g.gain.setValueAtTime(0.28 * m, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.85);
    src.connect(hp).connect(g).connect(out);
    src.start(t);
    src.stop(t + 1.0);
  }

  /* ---------- 编曲 ---------- */
  function pickBar(arr, barIndex) {
    if (!arr || !arr.length) return '';
    return arr[barIndex] || arr[0] || '';
  }

  function playDrumBar(c, noise, out, track, barIndex, totalBars, t0) {
    var beat = 60 / track.bpm;
    var step = beat / 4;
    var drumVol = Chip.trackValue(track, 'drumVol');
    var custom = track.drums;

    if (custom) {
      for (var s = 0; s < 16; s++) {
        var t = t0 + s * step;
        if (pickBar(custom.kick, barIndex).charAt(s) === 'x') kick(c, t, out, drumVol);
        if (pickBar(custom.snare, barIndex).charAt(s) === 'x') snare(c, noise, t, out, null, drumVol);
        if (pickBar(custom.hat, barIndex).charAt(s) === 'x') hat(c, noise, t, out, drumVol);
        if (pickBar(custom.crash, barIndex).charAt(s) === 'x') crash(c, noise, t, out, drumVol);
      }
      return;
    }

    var preset = Chip.DRUM_PRESETS[track.drum || 'basic'] || Chip.DRUM_PRESETS.basic;
    for (var i = 0; i < 16; i++) {
      var tt = t0 + i * step;
      if (preset.kick.charAt(i) === 'x') kick(c, tt, out, drumVol);
      if (preset.snare.charAt(i) === 'x') snare(c, noise, tt, out, null, drumVol);
      if (preset.hat.charAt(i) === 'x') hat(c, noise, tt, out, drumVol);
      if (preset.crash.charAt(i) === 'x') crash(c, noise, tt, out, drumVol);
    }

    /* v1 的预设装饰：每 8 小节加花（第 8 小节后半拍 16 分音符），末小节镲片 */
    if (barIndex % 8 === 7) {
      for (var f = 0; f < 8; f++) {
        snare(c, noise, t0 + 2 * beat + f * step, out, 0.18, drumVol);
      }
    }
    if (barIndex === totalBars - 1) {
      crash(c, noise, t0, out, drumVol);
    }
  }

  function scheduleBar(c, noise, graph, track, barIndex, t0) {
    var beat = 60 / track.bpm;
    var eighth = beat / 2;
    var noteLen = Chip.trackValue(track, 'noteLen');
    var octave = Chip.trackValue(track, 'octave');
    var swing = Chip.trackValue(track, 'swing');
    var leadWave = Chip.trackValue(track, 'leadWave');
    var bassWave = Chip.trackValue(track, 'bassWave');

    var mel = track.melody[barIndex];
    if (mel) {
      for (var i = 0; i < mel.length; i++) {
        var n = mel[i];
        if (!n) continue;
        if (octave) n = Chip.transpose(n, octave * 12);
        var freq = Chip.freqOf(n);
        if (!freq) continue;
        var t = t0 + i * eighth + (i % 2 === 1 ? swing * eighth * 0.5 : 0);
        playNote(c, freq, t, eighth * noteLen, leadWave, Chip.trackValue(track, 'leadVol'), graph);
      }
    }

    var bs = track.bass[barIndex];
    if (bs) {
      for (var j = 0; j < bs.length; j++) {
        var bn = bs[j];
        if (!bn) continue;
        var bf = Chip.freqOf(bn);
        if (!bf) continue;
        playNote(c, bf, t0 + j * beat, beat * 0.88, bassWave, Chip.trackValue(track, 'bassVol'), graph);
      }
    }

    playDrumBar(c, noise, graph, track, barIndex, track.melody.length, t0);
  }

  /* ---------- 调度 ---------- */
  function stopScheduler(seamlessAt) {
    if (schedulerId) {
      clearInterval(schedulerId);
      schedulerId = null;
    }
    if (switchTimer) {
      clearTimeout(switchTimer);
      switchTimer = null;
    }
    if (currentGraph) {
      var g = currentGraph;
      currentGraph = null;
      try {
        var now = ctx.currentTime;
        g.gain.cancelScheduledValues(now);
        g.gain.setValueAtTime(g.gain.value, now);
        if (seamlessAt != null && seamlessAt > now) {
          /* 无缝交接：旧轨保持到交接点，再在 0.15s 内淡出，避免切断残响 */
          g.gain.setValueAtTime(g.gain.value, seamlessAt);
          g.gain.linearRampToValueAtTime(0.0001, seamlessAt + 0.15);
          var wait = Math.max(0, (seamlessAt - now + 0.35) * 1000);
          setTimeout(function () {
            try { g.disconnect(); } catch (e) {}
          }, wait);
        } else {
          g.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
          setTimeout(function () {
            try { g.disconnect(); } catch (e) {}
          }, 260);
        }
      } catch (e) {
        try { g.disconnect(); } catch (ignored) {}
      }
    }
    generation++;
  }

  var SWITCH_LEAD_MS = 120;

  function scheduleAutoNext(gen, track, totalBars, barDur) {
    var switchAt = loopStartTime + ROUNDS_BEFORE_SWITCH * totalBars * barDur;
    /* 提前 120ms 触发，让下一首在交接点之前完成生成与预排 */
    var delay = Math.max(0, (switchAt - ctx.currentTime) * 1000 - SWITCH_LEAD_MS);
    if (switchTimer) {
      clearTimeout(switchTimer);
      switchTimer = null;
    }
    switchTimer = setTimeout(function () {
      if (gen === generation && autoNext && autoNextCallback) {
        autoNextCallback(switchAt);
      }
    }, delay);
  }

  function startPump(gen, graph, track) {
    var totalBars = track.melody.length;
    var barDur = (60 / track.bpm) * 4;
    var nextBarTime = loopStartTime;

    function pump() {
      if (gen !== generation) return;
      var horizon = ctx.currentTime + LOOKAHEAD;
      while (nextBarTime < horizon) {
        if (autoNext && playCount >= ROUNDS_BEFORE_SWITCH) break;
        scheduleBar(ctx, noiseBuffer, graph, track, barPtr % totalBars, nextBarTime);
        barPtr++;
        if (barPtr % totalBars === 0) playCount++;
        nextBarTime += barDur;
      }
      if (autoNext && playCount >= ROUNDS_BEFORE_SWITCH) {
        if (schedulerId) {
          clearInterval(schedulerId);
          schedulerId = null;
        }
        scheduleAutoNext(gen, track, totalBars, barDur);
      }
    }

    pump();
    schedulerId = setInterval(pump, SCHEDULER_INTERVAL);
  }

  function play(track, options) {
    options = options || {};
    if (!ctx) init();

    var seamless = !!options.seamless;
    var startAt = options.startAt;
    stopScheduler(seamless && startAt != null ? startAt : null);

    currentTrack = track;
    autoNextCallback = options.onAutoNext || null;
    if (options.autoNext != null) autoNext = !!options.autoNext;

    var gen = ++generation;
    var graph = createGraph(ctx, noiseBuffer, track, master);
    currentGraph = graph;
    if (seamless) {
      /* 交接模式：不做淡入，第一小节精确对齐上一首结束时刻 */
      graph.gain.setValueAtTime(1, ctx.currentTime);
    } else {
      graph.gain.setValueAtTime(0, ctx.currentTime);
      graph.gain.linearRampToValueAtTime(1, ctx.currentTime + 0.06);
    }

    loopStartTime = (startAt != null && startAt > ctx.currentTime)
      ? startAt
      : ctx.currentTime + 0.12;
    barPtr = 0;
    playCount = 0;
    playing = true;

    startPump(gen, graph, track);
    return gen;
  }

  function stop() {
    stopScheduler();
    playing = false;
    loopStartTime = 0;
  }

  function setAutoNext(on) {
    autoNext = !!on;
    if (autoNext && playing && currentTrack && playCount >= ROUNDS_BEFORE_SWITCH) {
      var totalBars = currentTrack.melody.length;
      var barDur = (60 / currentTrack.bpm) * 4;
      scheduleAutoNext(generation, currentTrack, totalBars, barDur);
    }
  }

  function setVolume(v) {
    volume = Math.max(0, Math.min(1, v));
    if (master) master.gain.value = volume;
  }

  function getVolume() {
    return volume;
  }

  function getState() {
    return {
      playing: playing,
      track: currentTrack,
      autoNext: autoNext,
      loopStartTime: loopStartTime,
      playCount: playCount,
      currentTime: ctx ? ctx.currentTime : 0
    };
  }

  function getSpectrum() {
    if (!analyser) return null;
    analyser.getByteFrequencyData(spectrumBuf);
    return spectrumBuf;
  }

  /* 离线渲染整首（rounds 遍），用于 WAV 导出 */
  function renderOffline(track, options) {
    options = options || {};
    var rounds = options.rounds || 1;
    var sampleRate = options.sampleRate || 44100;
    var totalBars = Math.max(1, track.melody.length);
    var barDur = (60 / track.bpm) * 4;
    var musicDur = rounds * totalBars * barDur;
    var tail = 2.5;
    var duration = musicDur + tail + 0.2;

    var OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    var oc = new OAC(2, Math.ceil(sampleRate * duration), sampleRate);
    var noise = buildNoise(oc);
    var graph = createGraph(oc, noise, track, oc.destination);
    graph.gain.setValueAtTime(0, 0);
    graph.gain.linearRampToValueAtTime(1, 0.06);

    var t = 0.1;
    for (var r = 0; r < rounds; r++) {
      for (var b = 0; b < totalBars; b++) {
        scheduleBar(oc, noise, graph, track, b, t);
        t += barDur;
      }
    }
    return oc.startRendering();
  }

  Chip.Engine = {
    init: init,
    play: play,
    stop: stop,
    setAutoNext: setAutoNext,
    setVolume: setVolume,
    getVolume: getVolume,
    getState: getState,
    getSpectrum: getSpectrum,
    renderOffline: renderOffline,
    isPlaying: function () { return playing; },
    getContext: function () { return ctx; }
  };
})();

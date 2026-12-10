/* 8-Bit Chiptune — 歌单页逻辑
 * 列表渲染、播放控制、可视化、音量、自动连播。
 */
(function () {
  'use strict';
  var Chip = window.Chip;
  var engine = Chip.Engine;
  var tracks = Chip.TRACKS;

  var playlistEl = document.getElementById('playlist');
  var vizEl = document.getElementById('viz');
  var barGridEl = document.getElementById('barGrid');
  var nowNameEl = document.getElementById('nowName');
  var nowInfoEl = document.getElementById('nowInfo');
  var btnPlay = document.getElementById('btnPlay');
  var btnAuto = document.getElementById('btnAuto');
  var volSlider = document.getElementById('volSlider');
  var volVal = document.getElementById('volVal');

  var currentTrack = 0;
  var autoNext = false;
  var rafId = null;
  var bars = [];
  var cells = [];
  var vizUsableH = 100;

  var MIN_H = 8;

  /* ---------- 可视化波形条 ---------- */
  function buildBars() {
    for (var i = 0; i < 24; i++) {
      var el = document.createElement('div');
      el.className = 'bar';
      vizEl.appendChild(el);
      bars.push(el);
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
    for (i = 0; i < bars.length; i++) {
      var v = data[i * 2] || 0;
      if (v > peak) peak = v;
    }

    if (peak < 12) {
      for (i = 0; i < bars.length; i++) bars[i].style.height = MIN_H + 'px';
      return;
    }

    var range = vizUsableH - MIN_H;
    for (i = 0; i < bars.length; i++) {
      var vv = data[i * 2] || 0;
      bars[i].style.height = (MIN_H + (vv / peak) * range).toFixed(1) + 'px';
    }
  }

  /* ---------- 曲目列表 ---------- */
  function buildBarGrid(n) {
    barGridEl.innerHTML = '';
    cells = [];
    for (var i = 0; i < n; i++) {
      var el = document.createElement('div');
      el.className = 'cell';
      barGridEl.appendChild(el);
      cells.push(el);
    }
  }

  function renderPlaylist() {
    var lang = Chip.getLang();
    playlistEl.innerHTML = '';
    tracks.forEach(function (t, i) {
      var item = document.createElement('div');
      item.className = 'track-item';
      item.innerHTML =
        '<div class="idx">' + String(i + 1).padStart(2, '0') + '</div>' +
        '<div><div class="name">' + t.name[lang] + '</div>' +
        '<div class="desc">' + Chip.trackDesc(t, lang) + '</div></div>' +
        '<div class="eq"><span></span><span></span><span></span><span></span></div>';
      item.addEventListener('click', function () {
        if (engine.isPlaying()) {
          playTrack(i);
        } else {
          currentTrack = i;
          updateActive();
          updatePlayerInfo();
        }
      });
      playlistEl.appendChild(item);
    });
    updateActive();
  }

  function updateActive() {
    var items = playlistEl.children;
    for (var i = 0; i < items.length; i++) {
      items[i].classList.toggle('active', i === currentTrack);
    }
  }

  function updatePlayerInfo() {
    var t = tracks[currentTrack];
    var lang = Chip.getLang();
    nowNameEl.textContent = t.name[lang];
    nowInfoEl.textContent = Chip.trackDesc(t, lang);
    btnPlay.textContent = engine.isPlaying() ? Chip.t('stop', lang) : Chip.t('play', lang);
    btnAuto.textContent = autoNext ? Chip.t('autoOn', lang) : Chip.t('autoOff', lang);
    btnAuto.classList.toggle('on', autoNext);
    buildBarGrid(t.melody.length);
  }

  /* ---------- 播放控制 ---------- */
  function playTrack(index) {
    currentTrack = index;
    engine.play(tracks[index], { autoNext: autoNext, onAutoNext: playNext });
    updateActive();
    updatePlayerInfo();
  }

  function playNext() {
    playTrack((currentTrack + 1) % tracks.length);
  }

  function stopAll() {
    engine.stop();
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    updatePlayerInfo();
    for (var i = 0; i < cells.length; i++) cells[i].classList.remove('on');
    for (var j = 0; j < bars.length; j++) bars[j].style.height = MIN_H + 'px';
  }

  /* ---------- 动画循环 ---------- */
  function animate() {
    if (!engine.isPlaying()) return;
    updateViz();

    var state = engine.getState();
    if (state.loopStartTime > 0 && cells.length && state.track) {
      var elapsed = state.currentTime - state.loopStartTime;
      if (elapsed >= 0) {
        var t = state.track;
        var barDur = (60 / t.bpm) * 4;
        var bar = Math.floor(elapsed / barDur) % t.melody.length;
        for (var i = 0; i < cells.length; i++) {
          cells[i].classList.toggle('on', i === bar);
        }
      }
    }

    rafId = requestAnimationFrame(animate);
  }

  /* ---------- 事件 ---------- */
  btnPlay.addEventListener('click', function () {
    if (!engine.isPlaying()) {
      var ctx = engine.init();
      var start = function () {
        playTrack(currentTrack);
        measureViz();
        animate();
      };
      if (ctx.state === 'suspended' && ctx.resume) {
        ctx.resume().then(start, start);
      } else {
        start();
      }
    } else {
      stopAll();
    }
  });

  btnAuto.addEventListener('click', function () {
    autoNext = !autoNext;
    engine.setAutoNext(autoNext);
    updatePlayerInfo();
  });

  volSlider.addEventListener('input', function () {
    var v = volSlider.value / 100;
    engine.setVolume(v);
    volVal.textContent = Math.round(v * 100);
  });

  document.addEventListener('chip:langchange', function () {
    renderPlaylist();
    updatePlayerInfo();
  });

  window.addEventListener('resize', measureViz);

  /* ---------- 初始化 ---------- */
  Chip.UI.initPage();
  buildBars();
  measureViz();
  engine.setVolume(0.6);
  volSlider.value = 60;
  volVal.textContent = '60';
  renderPlaylist();
  updatePlayerInfo();
})();

/* 8-Bit Chiptune — 系列页
 * 读取 ?s=<seriesId>（或 s=mine），渲染横幅、曲目列表与播放器。
 */
(function () {
  'use strict';
  var Chip = window.Chip;
  var engine = Chip.Engine;

  var params = new URLSearchParams(window.location.search);
  var seriesId = params.get('s') || 'classic';
  var isMine = seriesId === 'mine';
  var series = Chip.getSeries(seriesId);

  var tracks = [];
  var pageName = { zh: '', en: '' };
  var pageDesc = { zh: '', en: '' };

  var bannerEl = document.getElementById('banner');
  var bannerImg = document.getElementById('bannerImg');
  var seriesNameEl = document.getElementById('seriesName');
  var seriesDescEl = document.getElementById('seriesDesc');
  var seriesMetaEl = document.getElementById('seriesMeta');
  var layoutEl = document.getElementById('seriesLayout');
  var emptyWrap = document.getElementById('emptyWrap');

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
  var autoNext = Chip.Storage.get(Chip.Storage.KEYS.autoNext, '0') === '1';
  var rafId = null;
  var bars = [];
  var cells = [];
  var vizUsableH = 100;
  var MIN_H = 8;

  /* ---------- 数据 ---------- */
  function loadTracks() {
    if (isMine) {
      var works = Chip.Storage.getJSON(Chip.Storage.KEYS.userTracks, []);
      if (!Array.isArray(works)) works = [];
      tracks = works
        .map(function (w) { return w && w.track; })
        .filter(function (t) { return t && t.melody && t.melody.length; });
      return;
    }
    if (series) {
      tracks = Chip.tracksBySeries(series.id);
      pageName = series.name;
      pageDesc = series.desc;
      document.body.style.setProperty('--accent', series.color);
      bannerImg.src = Chip.Covers.get(series);
    }
  }

  function trackName(t, i) {
    var name = t.name && t.name[Chip.getLang()];
    return name || (Chip.t('track') + ' ' + (i + 1));
  }

  /* ---------- 横幅 ---------- */
  function renderBanner() {
    var lang = Chip.getLang();
    seriesNameEl.textContent = isMine ? Chip.t('mineTitle', lang) : pageName[lang];
    seriesDescEl.textContent = isMine ? Chip.t('mineDesc', lang) : pageDesc[lang];
    seriesMetaEl.textContent = Chip.tracksLabel(tracks.length, lang);
    if (isMine) {
      bannerImg.style.display = 'none';
      bannerEl.style.background = 'linear-gradient(135deg, #1c1030 0%, #0d0d1a 55%)';
    }
  }

  function renderUnknown() {
    var lang = Chip.getLang();
    bannerEl.style.display = 'none';
    layoutEl.style.display = 'none';
    emptyWrap.innerHTML =
      '<div class="empty-state">' +
        '<div class="empty-title">' + Chip.t('unknownSeries', lang) + '</div>' +
        '<p>' + Chip.t('unknownSeriesHint', lang) + '</p>' +
        '<a class="btn" href="index.html">' + Chip.t('backHome', lang) + '</a>' +
      '</div>';
  }

  function renderEmptyMine() {
    var lang = Chip.getLang();
    layoutEl.style.display = 'none';
    emptyWrap.innerHTML =
      '<div class="empty-state">' +
        '<div class="empty-title">' + Chip.t('emptyMine', lang) + '</div>' +
        '<p>' + Chip.t('emptyMineHint', lang) + '</p>' +
        '<a class="btn" href="custom.html">' + Chip.t('compose', lang) + '</a>' +
      '</div>';
  }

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

  /* ---------- 列表 ---------- */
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

  function startJourneyFrom(track) {
    try {
      sessionStorage.setItem('chip8.journeySeed', JSON.stringify({
        name: track.name,
        track: track
      }));
    } catch (e) {}
    window.location.href = 'journey.html';
  }

  function renderPlaylist() {
    var lang = Chip.getLang();
    playlistEl.innerHTML = '';
    tracks.forEach(function (t, i) {
      var item = document.createElement('div');
      item.className = 'track-item';
      item.innerHTML =
        '<div class="idx">' + String(i + 1).padStart(2, '0') + '</div>' +
        '<div><div class="name">' + trackName(t, i) + '</div>' +
        '<div class="desc">' + Chip.trackDesc(t, lang) + '</div></div>' +
        '<div class="eq"><span></span><span></span><span></span><span></span></div>' +
        '<button class="journey-btn" title="从此曲出发随机旅程 / Random journey from this track" ' +
          'aria-label="从此曲出发随机旅程 / Random journey from this track">◈</button>';
      item.addEventListener('click', function () {
        if (engine.isPlaying()) {
          playTrack(i);
        } else {
          currentTrack = i;
          updateActive();
          updatePlayerInfo();
        }
      });
      item.querySelector('.journey-btn').addEventListener('click', function (e) {
        e.stopPropagation();
        startJourneyFrom(t);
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
    if (!t) return;
    var lang = Chip.getLang();
    nowNameEl.textContent = trackName(t, currentTrack);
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

  /* 键盘切换曲目：播放中直接切歌，停止时仅选中 */
  function selectTrack(index) {
    currentTrack = index;
    if (engine.isPlaying()) playTrack(index);
    else {
      updateActive();
      updatePlayerInfo();
    }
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
  function bindEvents() {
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
      Chip.Storage.set(Chip.Storage.KEYS.autoNext, autoNext ? '1' : '0');
      updatePlayerInfo();
    });

    volSlider.addEventListener('input', function () {
      var v = volSlider.value / 100;
      engine.setVolume(v);
      volVal.textContent = Math.round(v * 100);
      Chip.Storage.set(Chip.Storage.KEYS.volume, v);
    });

    document.addEventListener('keydown', function (e) {
      var tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      if (e.code === 'Space') {
        e.preventDefault();
        btnPlay.click();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        selectTrack((currentTrack + 1) % tracks.length);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        selectTrack((currentTrack - 1 + tracks.length) % tracks.length);
      } else if (e.key === 'Escape') {
        stopAll();
      }
    });
  }

  document.addEventListener('chip:langchange', function () {
    if (series || isMine) renderBanner();
    if (tracks.length) {
      renderPlaylist();
      updatePlayerInfo();
    }
  });

  window.addEventListener('resize', measureViz);

  /* ---------- 初始化 ---------- */
  Chip.UI.initPage();
  loadTracks();

  if (!isMine && !series) {
    renderUnknown();
  } else if (!tracks.length) {
    renderBanner();
    if (isMine) renderEmptyMine();
    else renderUnknown();
  } else {
    renderBanner();
    buildBars();
    measureViz();
    var savedVol = Chip.Storage.getNumber(Chip.Storage.KEYS.volume, 0.6);
    engine.setVolume(savedVol);
    volSlider.value = Math.round(savedVol * 100);
    volVal.textContent = Math.round(savedVol * 100);
    renderPlaylist();
    updatePlayerInfo();
    bindEvents();
  }
})();

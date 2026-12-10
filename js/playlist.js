/* 8-Bit Chiptune — 系列页
 * 读取 ?s=<seriesId>（或 s=mine），渲染横幅、曲目列表与播放器。
 */
var Chip = window.Chip;
Chip.Pages = Chip.Pages || {};
Chip.Pages.playlist = function () {
  'use strict';
  var Chip = window.Chip;
  var engine = Chip.Engine;

  var params = (Chip.route && Chip.route.params) ? Chip.route.params : new URLSearchParams(window.location.search);
  var seriesId = params.get('s') || 'classic';
  var isMine = seriesId === 'mine';
  var isFavorites = seriesId === 'favorites';
  var series = Chip.getSeries(seriesId);

  var tracks = [];
  var trackAuthors = [];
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
  var pixelViz = null;
  var cells = [];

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
    if (isFavorites) {
      var items = Chip.Collection ? Chip.Collection.list() : [];
      tracks = items.map(function (it) { return it.track; });
      trackAuthors = items.map(function (it) { return it.author || ''; });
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
    if (isMine) {
      seriesNameEl.textContent = Chip.t('mineTitle', lang);
      seriesDescEl.textContent = Chip.t('mineDesc', lang);
    } else if (isFavorites) {
      seriesNameEl.textContent = Chip.t('collectionTitle', lang);
      seriesDescEl.textContent = Chip.t('collectionDesc', lang);
    } else {
      seriesNameEl.textContent = pageName[lang];
      seriesDescEl.textContent = pageDesc[lang];
    }
    seriesMetaEl.textContent = Chip.tracksLabel(tracks.length, lang);
    if (isMine || isFavorites) {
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

  function renderEmptyCollection() {
    var lang = Chip.getLang();
    layoutEl.style.display = 'none';
    emptyWrap.innerHTML =
      '<div class="empty-state">' +
        '<div class="empty-title">' + Chip.t('emptyCollection', lang) + '</div>' +
        '<p>' + Chip.t('emptyCollectionHint', lang) + '</p>' +
        '<a class="btn" href="index.html">' + Chip.t('backHome', lang) + '</a>' +
      '</div>';
  }

  /* ---------- 像素可视化 ---------- */
  function initPixelViz() {
    var canvas = document.createElement('canvas');
    canvas.className = 'pixel-canvas';
    vizEl.appendChild(canvas);
    pixelViz = Chip.PixelViz.create(canvas);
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
    Chip.go('journey');
  }

  function renderPlaylist() {
    var lang = Chip.getLang();
    playlistEl.innerHTML = '';
    tracks.forEach(function (t, i) {
      var desc = Chip.trackDesc(t, lang);
      if (isFavorites && trackAuthors[i]) {
        desc = (lang === 'zh' ? '作者：' : 'by ') + trackAuthors[i] + ' · ' + desc;
      }
      var item = document.createElement('div');
      item.className = 'track-item';
      item.innerHTML =
        '<div class="idx">' + String(i + 1).padStart(2, '0') + '</div>' +
        '<div><div class="name">' + trackName(t, i) + '</div>' +
        '<div class="desc">' + desc + '</div></div>' +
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
    if (pixelViz) pixelViz.reset();
  }

  /* ---------- 动画循环 ---------- */
  function animate() {
    if (!engine.isPlaying()) return;
    if (pixelViz) pixelViz.draw();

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

    var btnJourney = document.getElementById('btnJourney');
    if (btnJourney) {
      btnJourney.addEventListener('click', function () {
        if (tracks[currentTrack]) startJourneyFrom(tracks[currentTrack]);
      });
    }
  }

  document.addEventListener('chip:langchange', function () {
    if (series || isMine || isFavorites) renderBanner();
    if (tracks.length) {
      renderPlaylist();
      updatePlayerInfo();
    }
  });

  /* ---------- 初始化 ---------- */
  Chip.UI.initPage();
  loadTracks();

  if (!isMine && !isFavorites && !series) {
    renderUnknown();
  } else if (!tracks.length) {
    renderBanner();
    if (isMine) renderEmptyMine();
    else if (isFavorites) renderEmptyCollection();
    else renderUnknown();
  } else {
    renderBanner();
    initPixelViz();
    var savedVol = Chip.Storage.getNumber(Chip.Storage.KEYS.volume, 0.6);
    engine.setVolume(savedVol);
    volSlider.value = Math.round(savedVol * 100);
    volVal.textContent = Math.round(savedVol * 100);
    renderPlaylist();
    updatePlayerInfo();
    bindEvents();
  }
};

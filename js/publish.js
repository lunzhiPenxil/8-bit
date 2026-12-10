/* 8-Bit Chiptune — 发布作品页
 * 只读成品：试听、像素可视化、加入「我的作品」，不提供编辑入口。
 */
var Chip = window.Chip;
Chip.Pages = Chip.Pages || {};
Chip.Pages.publish = function () {
  'use strict';
  var Chip = window.Chip;
  var engine = Chip.Engine;

  var track = null;
  var playing = false;
  var pixelViz = null;
  var cells = [];
  var rafId = null;
  var favAdded = false;
  var author = '';

  var nameEl = document.getElementById('publishName');
  var metaEl = document.getElementById('publishMeta');
  var authorEl = document.getElementById('publishAuthorLine');
  var cardEl = document.getElementById('publishCard');
  var errorEl = document.getElementById('publishError');
  var btnPlay = document.getElementById('btnPlayPublish');
  var btnAdd = document.getElementById('btnAdd');
  var btnJourney = document.getElementById('btnJourneyFrom');
  var linkCollection = document.getElementById('linkCollection');
  var statusEl = document.getElementById('publishStatus');
  var vizEl = document.getElementById('viz');
  var barGrid = document.getElementById('barGrid');
  var volSlider = document.getElementById('volSlider');
  var volVal = document.getElementById('volVal');

  function parseHash() {
    var params = (Chip.route && Chip.route.params) ? Chip.route.params : new URLSearchParams(location.hash ? location.hash.slice(1) : '');
    var payload = params.get('s');
    if (!payload) return null;
    try {
      var t = Chip.Codec.decode(payload);
      var name = params.get('n') || '';
      if (name) t.name = { zh: name, en: name };
      author = params.get('a') || '';
      return t;
    } catch (e) {
      return null;
    }
  }

  function displayName() {
    var lang = Chip.getLang();
    if (!track) return '—';
    var name = track.name && (track.name[lang] || track.name.zh || track.name.en);
    return name || (lang === 'zh' ? '未命名作品' : 'Untitled');
  }

  function updateInfo() {
    var lang = Chip.getLang();
    nameEl.textContent = displayName();
    if (track) {
      metaEl.textContent = Chip.keyLabel(track.key, lang) + ' · ' + track.bpm + ' BPM · ' +
        track.melody.length + Chip.t('bars');
    }
    if (authorEl) {
      var who = author || (lang === 'zh' ? '匿名' : 'Anonymous');
      authorEl.textContent = Chip.t('byAuthor', lang) + who;
    }
    btnPlay.textContent = playing ? Chip.t('stop') : Chip.t('composePlay');
    btnAdd.textContent = favAdded
      ? Chip.t('addedToFavorites')
      : ('＋ ' + Chip.t('addToFavorites'));
    btnJourney.textContent = Chip.t('journeyBtn');
    linkCollection.textContent = Chip.t('viewFavorites');
  }

  function buildCells(n) {
    barGrid.innerHTML = '';
    cells = [];
    for (var i = 0; i < n; i++) {
      var el = document.createElement('div');
      el.className = 'cell';
      barGrid.appendChild(el);
      cells.push(el);
    }
  }

  function tick() {
    if (!engine.isPlaying()) {
      rafId = null;
      return;
    }
    if (pixelViz) pixelViz.draw();
    var st = engine.getState();
    if (st.loopStartTime > 0 && cells.length && st.track) {
      var elapsed = st.currentTime - st.loopStartTime;
      if (elapsed >= 0) {
        var barDur = (60 / st.track.bpm) * 4;
        var bar = Math.floor(elapsed / barDur) % st.track.melody.length;
        for (var i = 0; i < cells.length; i++) {
          cells[i].classList.toggle('on', i === bar);
        }
      }
    }
    rafId = requestAnimationFrame(tick);
  }

  function start() {
    if (!track) return;
    var ctx = engine.init();
    var go = function () {
      engine.play(track, { autoNext: false });
      playing = true;
      updateInfo();
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(tick);
    };
    if (ctx.state === 'suspended' && ctx.resume) {
      ctx.resume().then(go, go);
    } else {
      go();
    }
  }

  function stop() {
    engine.stop();
    playing = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    for (var i = 0; i < cells.length; i++) cells[i].classList.remove('on');
    if (pixelViz) pixelViz.reset();
    updateInfo();
  }

  function addToFavorites() {
    if (!track || favAdded) return;
    Chip.Collection.save(track, author);
    favAdded = true;
    linkCollection.hidden = false;
    statusEl.textContent = Chip.t('addedToFavorites');
    updateInfo();
  }

  function startJourneyFrom() {
    if (!track) return;
    try {
      sessionStorage.setItem('chip8.journeySeed', JSON.stringify({
        name: track.name,
        track: track
      }));
    } catch (e) {}
    Chip.go('journey');
  }

  function init() {
    Chip.UI.initPage();
    track = parseHash();
    if (!track) {
      cardEl.hidden = true;
      errorEl.hidden = false;
      return;
    }

    var canvas = document.createElement('canvas');
    canvas.className = 'pixel-canvas';
    vizEl.appendChild(canvas);
    pixelViz = Chip.PixelViz.create(canvas);
    buildCells(track.melody.length);

    var savedVol = Chip.Storage.getNumber(Chip.Storage.KEYS.volume, 0.6);
    engine.setVolume(savedVol);
    volSlider.value = Math.round(savedVol * 100);
    volVal.textContent = Math.round(savedVol * 100);

    btnPlay.addEventListener('click', function () {
      if (playing) stop();
      else start();
    });

    volSlider.addEventListener('input', function () {
      var v = volSlider.value / 100;
      engine.setVolume(v);
      volVal.textContent = Math.round(v * 100);
      Chip.Storage.set(Chip.Storage.KEYS.volume, v);
    });

    btnAdd.addEventListener('click', addToFavorites);
    btnJourney.addEventListener('click', startJourneyFrom);
    document.addEventListener('chip:langchange', updateInfo);
    updateInfo();
  }

  init();
};

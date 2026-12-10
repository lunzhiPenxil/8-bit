/* 8-Bit Chiptune — 首页
 * 渲染系列卡片网格与「我的作品」入口。
 */
var Chip = window.Chip;
Chip.Pages = Chip.Pages || {};
Chip.Pages.home = function () {
  'use strict';
  var Chip = window.Chip;

  var seriesGrid = document.getElementById('seriesGrid');
  var mineSection = document.getElementById('mineSection');
  var collectionSection = document.getElementById('collectionSection');

  function tracksLabel(n) {
    return Chip.tracksLabel(n);
  }

  function renderSeries() {
    var lang = Chip.getLang();
    seriesGrid.innerHTML = '';
    Chip.SERIES.forEach(function (s) {
      var tracks = Chip.tracksBySeries(s.id);
      var card = document.createElement('a');
      card.className = 'series-card';
      card.href = 'series.html?s=' + encodeURIComponent(s.id);
      card.style.setProperty('--series-color', s.color);
      card.innerHTML =
        '<div class="cover"><img alt="" src="' + Chip.Covers.get(s) + '"></div>' +
        '<div class="series-body">' +
          '<div class="series-name">' + s.name[lang] + '</div>' +
          '<div class="series-desc">' + s.desc[lang] + '</div>' +
          '<div class="series-meta">' +
            '<span>' + tracksLabel(tracks.length) + '</span>' +
            '<span class="enter">▶</span>' +
          '</div>' +
        '</div>';
      seriesGrid.appendChild(card);
    });
  }

  function renderMine() {
    var lang = Chip.getLang();
    var mine = Chip.Storage.getJSON(Chip.Storage.KEYS.userTracks, []);
    if (!Array.isArray(mine)) mine = [];

    mineSection.innerHTML = '';
    var card = document.createElement('a');
    card.className = 'mine-card';
    card.href = 'series.html?s=mine';
    card.innerHTML =
      '<span class="mine-icon">◆</span>' +
      '<div class="mine-info">' +
        '<div class="mine-title">' + Chip.t('mineTitle', lang) + '</div>' +
        '<div class="mine-sub">' +
          (mine.length ? tracksLabel(mine.length) : Chip.t('mineEmpty', lang)) +
        '</div>' +
      '</div>' +
      '<span class="mine-enter">▶</span>';
    mineSection.appendChild(card);
  }

  function renderCollection() {
    if (!collectionSection) return;
    var lang = Chip.getLang();
    var items = Chip.Collection ? Chip.Collection.list() : [];
    collectionSection.innerHTML = '';
    var card = document.createElement('a');
    card.className = 'mine-card';
    card.href = 'series.html?s=favorites';
    card.innerHTML =
      '<span class="mine-icon">★</span>' +
      '<div class="mine-info">' +
        '<div class="mine-title">' + Chip.t('collectionTitle', lang) + '</div>' +
        '<div class="mine-sub">' +
          (items.length ? tracksLabel(items.length) : Chip.t('emptyCollectionHint', lang)) +
        '</div>' +
      '</div>' +
      '<span class="mine-enter">▶</span>';
    collectionSection.appendChild(card);
  }

  function renderAll() {
    renderSeries();
    renderMine();
    renderCollection();
  }

  Chip.UI.initPage();
  renderAll();
  document.addEventListener('chip:langchange', renderAll);
};

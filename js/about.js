/* 8-Bit Chiptune — 关于页逻辑
 * 渲染系列导览（语言切换时重建）。
 */
var Chip = window.Chip;
Chip.Pages = Chip.Pages || {};
Chip.Pages.about = function () {
  'use strict';
  var Chip = window.Chip;
  var box = document.getElementById('seriesLines');

  function renderSeries() {
    var lang = Chip.getLang();
    box.innerHTML = '';
    Chip.SERIES.forEach(function (s) {
      var n = Chip.tracksBySeries(s.id).length;
      var row = document.createElement('div');
      row.className = 'series-line';
      row.innerHTML =
        '<span class="dot" style="background:' + s.color + ';color:' + s.color + '"></span>' +
        '<span class="nm">' + s.name[lang] + '</span>' +
        '<span class="ds">' + s.desc[lang] + ' · ' + Chip.tracksLabel(n, lang) + '</span>';
      box.appendChild(row);
    });
  }

  Chip.UI.initPage();
  renderSeries();
  document.addEventListener('chip:langchange', renderSeries);
};

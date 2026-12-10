/* 8-Bit Chiptune — 曲目聚合
 * 各系列曲目文件定义 Chip.TRACKS_<SERIES>，这里合并为 Chip.TRACKS。
 * 加载顺序：各 tracks-*.js 之后、engine/playlist 之前。
 */
(function () {
  'use strict';
  var Chip = (window.Chip = window.Chip || {});

  var all = [];
  if (Chip.TRACKS_CLASSIC) all = all.concat(Chip.TRACKS_CLASSIC);
  if (Chip.TRACKS_DEEP_SPACE) all = all.concat(Chip.TRACKS_DEEP_SPACE);
  if (Chip.TRACKS_ARCADE) all = all.concat(Chip.TRACKS_ARCADE);
  if (Chip.TRACKS_NEON_CITY) all = all.concat(Chip.TRACKS_NEON_CITY);

  Chip.TRACKS = all;

  Chip.tracksBySeries = function (seriesId) {
    return Chip.TRACKS.filter(function (t) {
      return t.series === seriesId;
    });
  };
})();

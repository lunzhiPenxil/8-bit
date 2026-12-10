/* 8-Bit Chiptune — 本地存储封装
 * localStorage 在 file:// 或隐私模式下可能不可用，全部操作静默降级。
 */
(function () {
  'use strict';
  var Chip = (window.Chip = window.Chip || {});

  var KEYS = {
    lang: 'chip8.lang',
    volume: 'chip8.volume',
    autoNext: 'chip8.autoNext',
    userTracks: 'chip8.userTracks.v1',
    draft: 'chip8.draft.v1',
    settings: 'chip8.settings.v1',
    lastTrack: 'chip8.lastTrack.v1'
  };

  function get(key, fallback) {
    try {
      var raw = window.localStorage.getItem(key);
      return raw == null ? fallback : raw;
    } catch (e) {
      return fallback;
    }
  }

  function set(key, value) {
    try {
      window.localStorage.setItem(key, String(value));
      return true;
    } catch (e) {
      return false;
    }
  }

  function remove(key) {
    try {
      window.localStorage.removeItem(key);
      return true;
    } catch (e) {
      return false;
    }
  }

  function getNumber(key, fallback) {
    var raw = get(key, null);
    var n = parseFloat(raw);
    return isFinite(n) ? n : fallback;
  }

  function getJSON(key, fallback) {
    var raw = get(key, null);
    if (raw == null) return fallback;
    try {
      var v = JSON.parse(raw);
      return v == null ? fallback : v;
    } catch (e) {
      return fallback;
    }
  }

  function setJSON(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      return false;
    }
  }

  Chip.Storage = {
    KEYS: KEYS,
    get: get,
    set: set,
    remove: remove,
    getNumber: getNumber,
    getJSON: getJSON,
    setJSON: setJSON
  };

  /* ---------- 我的作品（localStorage） ---------- */
  function worksList() {
    var list = getJSON(KEYS.userTracks, []);
    if (!Array.isArray(list)) return [];
    return list.filter(function (w) {
      return w && w.track && w.track.melody && w.track.melody.length;
    }).sort(function (a, b) {
      return (b.updatedAt || 0) - (a.updatedAt || 0);
    });
  }

  function worksGet(id) {
    var list = worksList();
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) return list[i];
    }
    return null;
  }

  function worksSave(track) {
    var list = worksList();
    var id = typeof track.id === 'string' && /^work-/.test(track.id)
      ? track.id
      : 'work-' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36);
    var copy = JSON.parse(JSON.stringify(track));
    copy.id = id;
    copy.series = 'custom';

    var idx = -1;
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) { idx = i; break; }
    }
    var now = Date.now();
    var work;
    if (idx >= 0) {
      work = list[idx];
      work.name = copy.name;
      work.track = copy;
      work.updatedAt = now;
    } else {
      work = { id: id, name: copy.name, createdAt: now, updatedAt: now, track: copy };
      list.push(work);
    }
    setJSON(KEYS.userTracks, list);
    return work;
  }

  function worksRemove(id) {
    var list = worksList().filter(function (w) { return w.id !== id; });
    setJSON(KEYS.userTracks, list);
    return list;
  }

  Chip.Works = {
    list: worksList,
    get: worksGet,
    save: worksSave,
    remove: worksRemove
  };
})();

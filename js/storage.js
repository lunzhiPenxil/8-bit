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
})();

/* 单文件入口：导入全部模块与页面，按 hash 路由注入对应页面并初始化。
 * 路由格式：#/home、#/series?s=classic、#/custom、#/publish?s=...&n=...&a=...
 */
import qrcode from '../../vendor/qrcodegen.js';
import '../env.js';
import '../config.js';
import '../storage.js';
import '../i18n.js';
import '../series.js';
import '../tracks/tracks-classic.js';
import '../tracks/tracks-deep-space.js';
import '../tracks/tracks-arcade.js';
import '../tracks/tracks-neon-city.js';
import '../tracks.js';
import '../covers.js';
import '../engine.js';
import '../pixel-viz.js';
import '../grid.js';
import '../generate.js';
import '../codec.js';
import '../wav.js';
import '../share.js';
import '../ui.js';
import '../home.js';
import '../playlist.js';
import '../composer.js';
import '../journey.js';
import '../publish.js';
import '../about.js';
import '../pwa.js';

window.qrcode = qrcode;

(function () {
  'use strict';
  var Chip = window.Chip;
  Chip.ROUTER = true;
  Chip.SINGLE = import.meta.env.MODE === 'single';

  var PAGE_FN = {
    home: 'home',
    series: 'playlist',
    custom: 'composer',
    journey: 'journey',
    publish: 'publish',
    about: 'about'
  };
  var PAGE_ALIAS = { index: 'home' };

  function parseRoute() {
    var raw = (location.hash || '').replace(/^#\/?/, '');
    var qi = raw.indexOf('?');
    var page = qi >= 0 ? raw.slice(0, qi) : raw;
    var query = qi >= 0 ? raw.slice(qi + 1) : '';
    if (!page) page = 'home';
    if (PAGE_ALIAS[page]) page = PAGE_ALIAS[page];
    return { page: page, params: new URLSearchParams(query) };
  }

  var route = parseRoute();
  Chip.route = route;

  var root = document.getElementById('appRoot');
  var tpl = document.querySelector('template[data-page="' + route.page + '"]');
  if (!tpl) {
    route.page = 'home';
    Chip.route = route;
    tpl = document.querySelector('template[data-page="home"]');
  }
  if (!tpl) throw new Error('no page template');

  root.innerHTML = tpl.innerHTML;

  var tzh = tpl.getAttribute('data-title-zh');
  var ten = tpl.getAttribute('data-title-en');
  if (tzh) document.body.setAttribute('data-title-zh', tzh);
  if (ten) document.body.setAttribute('data-title-en', ten);

  var pageClass = tpl.getAttribute('data-body-class') || '';
  var lang = (document.body.className.match(/lang-(zh|en)/) || ['lang-zh'])[0];
  document.body.className = (lang + ' ' + pageClass).trim();

  var fnName = PAGE_FN[route.page] || route.page;
  if (Chip.Pages[fnName]) Chip.Pages[fnName]();

  /* 站内 .html 链接统一转为 hash 路由（事件委托，兼容动态渲染的链接） */
  document.addEventListener('click', function (e) {
    var target = e.target;
    var a = target && target.closest ? target.closest('a[href]') : null;
    if (!a) return;
    var href = a.getAttribute('href');
    var m = /^(index|series|custom|journey|publish|about)\.html(\?[^#]*)?(#.*)?$/.exec(href);
    if (!m) return;
    e.preventDefault();
    var page = m[1] === 'index' ? 'home' : m[1];
    var query = m[2] ? m[2].slice(1) : '';
    if (m[3] && page === 'publish') {
      var h = m[3].slice(1);
      if (h.charAt(0) === 's') query = h;
    }
    if (page === 'home' && !query) {
      var clean = location.href.split('#')[0];
      if (location.href !== clean) location.href = clean;
      else location.reload();
      return;
    }
    var routeTarget = '#/' + page + (query ? '?' + query : '');
    if (location.hash === routeTarget) location.reload();
    else location.hash = routeTarget;
  });

  window.addEventListener('hashchange', function () {
    location.reload();
  });
})();

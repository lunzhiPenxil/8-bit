/* 8-Bit Chiptune — 通用 UI 工具
 * 页面初始化、语言按钮绑定。后续页面（首页/系列页/谱曲器/关于）共用。
 */
(function () {
  'use strict';
  var Chip = (window.Chip = window.Chip || {});

  Chip.go = function (page, params) {
    var qs = '';
    if (params) {
      var usp = new URLSearchParams();
      Object.keys(params).forEach(function (k) { usp.set(k, params[k]); });
      qs = '?' + usp.toString();
    }
    if (Chip.ROUTER) {
      if (page === 'home' && !qs) {
        location.href = location.href.split('#')[0];
        return;
      }
      var target = '#/' + page + qs;
      if (location.hash === target) location.reload();
      else location.hash = target;
    } else {
      var file = page === 'home' ? 'index.html' : page + '.html';
      location.href = file + qs;
    }
  };

  Chip.UI = {
    /* 应用语言并绑定语言切换按钮（按钮 id 统一为 langBtn） */
    initPage: function () {
      Chip.applyLang();
      var versionEl = document.getElementById('version');
      if (versionEl) versionEl.textContent = 'v' + Chip.VERSION;
      var btn = document.getElementById('langBtn');
      if (btn) {
        btn.addEventListener('click', function () {
          var next = Chip.getLang() === 'zh' ? 'en' : 'zh';
          Chip.setLang(next);
          document.dispatchEvent(new CustomEvent('chip:langchange'));
        });
      }
    }
  };
})();

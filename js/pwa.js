/* 8-Bit Chiptune — PWA 注册
 * 仅 http(s) 环境注册 Service Worker；file:// 下静默跳过。
 */
(function () {
  'use strict';
  if (!('serviceWorker' in navigator)) return;
  if (location.protocol !== 'http:' && location.protocol !== 'https:') return;
  if (window.Chip && Chip.DEV) return;
  if (!document.querySelector('link[rel="manifest"]')) return;
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('sw.js').catch(function () {
      /* 离线能力不可用时不影响主功能 */
    });
  });
})();

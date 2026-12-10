/* 谱曲器入口 */
import qrcode from '../../vendor/qrcodegen.js';
import '../env.js';
import '../config.js';
import '../storage.js';
import '../i18n.js';
import '../series.js';
import '../engine.js';
import '../grid.js';
import '../generate.js';
import '../codec.js';
import '../wav.js';
import '../share.js';
import '../ui.js';
import '../composer.js';
import '../pwa.js';

/* share.js 通过全局名访问二维码生成器 */
window.qrcode = qrcode;

Chip.Pages.composer();

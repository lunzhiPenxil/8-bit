/* 8-Bit Chiptune — 国际化（中 / 英）
 * 静态文案用 body.lang-zh / body.lang-en + .zh/.en 元素显隐；
 * 动态文案通过 Chip.t(key) 获取；语言偏好持久化。
 */
(function () {
  'use strict';
  var Chip = (window.Chip = window.Chip || {});

  Chip.I18N = {
    zh: {
      langButton: 'EN',
      siteTitle: '8-Bit 芯片音乐歌单',
      play: '▶ 播放',
      stop: '■ 停止',
      autoOn: '自动连播：开',
      autoOff: '自动连播：关',
      bars: ' 小节',
      volume: '音量',
      track: '曲目',
      homeTitle: '8-Bit 芯片音乐',
      homeSub: '原创循环 · 纯代码合成 · 支持自己谱曲',
      startListen: '开始收听',
      compose: '自己谱曲',
      series: '系列',
      tracksUnit: '首',
      mineTitle: '我的作品',
      mineDesc: '在谱曲器中创作并保存的循环。',
      mineEmpty: '还没有作品。去谱曲器创作第一段循环吧。',
      backToList: '← 全部系列',
      unknownSeries: '未找到该系列',
      unknownSeriesHint: '链接可能已失效，回到首页选择一个系列。',
      backHome: '返回首页',
      emptyMine: '还没有作品',
      emptyMineHint: '打开谱曲器，写下你的第一段 8-bit 循环。',
      composePlay: '▶ 试听',
      startJourney: '▶ 开始旅程',
      clearConfirm: '清空所有音符与鼓点？此操作可以撤销。',
      savedToast: '已保存到「我的作品」',
      shareLoaded: '已加载分享的曲目',
      shareTitle: '分享与导出',
      exportTitle: '导出',
      publish: '发布',
      publishTitle: '发布作品',
      publishLabel: '发布链接',
      publishHint: '接收者可试听并加入自己的收藏，但不能编辑。',
      importLabel: '导入',
      addToMine: '加入我的作品',
      addedToMine: '已加入我的作品',
      viewMine: '查看我的作品',
      invalidPublish: '发布链接无效或已损坏',
      exportHint: '导出为文件保存或分发；导入请使用工具栏的「导入」。',
      authorLabel: '署名',
      byAuthor: '作者：',
      addToFavorites: '加入收藏',
      addedToFavorites: '已收藏',
      viewFavorites: '查看我的收藏',
      collectionTitle: '我的收藏',
      collectionDesc: '收藏的发布作品，带作者署名。',
      emptyCollection: '还没有收藏',
      emptyCollectionHint: '打开别人发布的链接，试听后加入收藏。',
      journeyBtn: '◈ 随机旅程',
      addFavHint: '收藏他人发布的作品，不会混入「我的作品」。',


      worksTitle: '我的作品',
      worksEmpty: '还没有保存的作品',
      shareLabel: '分享链接',
      copy: '复制',
      copied: '已复制',
      downloadQr: '下载二维码',
      exportWav: '导出 WAV',
      importJson: '导入 JSON',
      rendering: '正在渲染 WAV…',
      wavDone: 'WAV 已导出',
      wavError: 'WAV 导出失败',
      importOk: '已导入作品',
      importFail: '无法识别该文件',
      deleteConfirm: '删除此作品？',
      load: '加载',
      remove: '删除',
      qrHint: '扫码打开并试听',
      longUrl: '链接较长，建议使用二维码或 JSON 分享',
      closeLabel: '关闭'
    },
    en: {
      langButton: '中',
      siteTitle: '8-Bit Chiptune Playlist',
      play: '▶ Play',
      stop: '■ Stop',
      autoOn: 'Auto-Play: On',
      autoOff: 'Auto-Play: Off',
      bars: ' bars',
      volume: 'VOL',
      track: 'TRACK',
      homeTitle: '8-Bit Chiptune',
      homeSub: 'ORIGINAL LOOPS · PURE CODE SYNTH · COMPOSE YOUR OWN',
      startListen: 'START LISTENING',
      compose: 'COMPOSE',
      series: 'SERIES',
      tracksUnit: 'TRACKS',
      mineTitle: 'MY TRACKS',
      mineDesc: 'Loops created and saved in the composer.',
      mineEmpty: 'No tracks yet. Create your first loop in the composer.',
      backToList: '← ALL SERIES',
      unknownSeries: 'SERIES NOT FOUND',
      unknownSeriesHint: 'This link may be outdated. Pick a series from the home page.',
      backHome: 'BACK HOME',
      emptyMine: 'NO TRACKS YET',
      emptyMineHint: 'Open the composer and write your first 8-bit loop.',
      composePlay: '▶ Preview',
      startJourney: '▶ START JOURNEY',
      clearConfirm: 'Clear all notes and drums? You can undo this.',
      savedToast: 'Saved to My Tracks',
      shareLoaded: 'Shared track loaded',
      shareTitle: 'Save & Share',
      exportTitle: 'EXPORT',
      publish: 'PUBLISH',
      publishTitle: 'PUBLISH TRACK',
      publishLabel: 'PUBLISH LINK',
      publishHint: 'Listeners can play it and add it to their own tracks, but cannot edit it.',
      importLabel: 'IMPORT',
      addToMine: 'ADD TO MY TRACKS',
      addedToMine: 'ADDED TO MY TRACKS',
      viewMine: 'VIEW MY TRACKS',
      invalidPublish: 'INVALID PUBLISH LINK',
      exportHint: 'Export as files; use the Import button to load JSON.',
      authorLabel: 'AUTHOR',
      byAuthor: 'by ',
      addToFavorites: 'ADD TO COLLECTION',
      addedToFavorites: 'ADDED TO COLLECTION',
      viewFavorites: 'VIEW MY COLLECTION',
      collectionTitle: 'MY COLLECTION',
      collectionDesc: 'Published tracks you saved, with author credits.',
      emptyCollection: 'NO COLLECTION YET',
      emptyCollectionHint: 'Open a published link, listen and add it to your collection.',
      journeyBtn: '◈ RANDOM JOURNEY',
      addFavHint: 'Save other people\'s published tracks without mixing them into My Tracks.',


      worksTitle: 'My Tracks',
      worksEmpty: 'No saved tracks yet',
      shareLabel: 'SHARE LINK',
      copy: 'COPY',
      copied: 'COPIED',
      downloadQr: 'DOWNLOAD QR',
      exportWav: 'EXPORT WAV',
      importJson: 'IMPORT JSON',
      rendering: 'Rendering WAV…',
      wavDone: 'WAV exported',
      wavError: 'WAV export failed',
      importOk: 'Track imported',
      importFail: 'Unrecognized file',
      deleteConfirm: 'Delete this track?',
      load: 'LOAD',
      remove: 'DELETE',
      qrHint: 'SCAN TO OPEN & LISTEN',
      longUrl: 'Link is long — use the QR code or JSON instead',
      closeLabel: 'Close'
    }
  };

  Chip.getLang = function () {
    var saved = Chip.Storage ? Chip.Storage.get(Chip.Storage.KEYS.lang, null) : null;
    return saved === 'en' ? 'en' : 'zh';
  };

  Chip.setLang = function (lang) {
    if (lang !== 'zh' && lang !== 'en') return;
    if (Chip.Storage) Chip.Storage.set(Chip.Storage.KEYS.lang, lang);
    Chip.applyLang(lang);
  };

  Chip.t = function (key, lang) {
    var l = lang || Chip.getLang();
    var table = Chip.I18N[l] || Chip.I18N.zh;
    return table[key] != null ? table[key] : key;
  };

  /* 调性展示文案：{ root, mode } → "A 小调" / "A Minor" */
  Chip.keyLabel = function (key, lang) {
    var l = lang || Chip.getLang();
    if (!key) return '';
    var label = Chip.SCALE_LABELS[key.mode];
    if (label) return key.root + ' ' + label[l];
    return key.root + ' ' + key.mode;
  };

  /* 曲目描述："A 小调 · 140 BPM · 32 小节" */
  Chip.trackDesc = function (track, lang) {
    var l = lang || Chip.getLang();
    return Chip.keyLabel(track.key, l) + ' · ' + track.bpm + ' BPM · ' +
      track.melody.length + Chip.I18N[l].bars;
  };

  /* 曲目数量："10 首" / "10 TRACKS"（英文单数 "1 TRACK"） */
  Chip.tracksLabel = function (n, lang) {
    var l = lang || Chip.getLang();
    var unit = Chip.t('tracksUnit', l);
    if (l === 'en' && n === 1) unit = 'TRACK';
    return n + ' ' + unit;
  };

  /* 应用语言到当前页面：body class、html lang、按钮、页面标题 */
  Chip.applyLang = function (lang) {
    var l = lang || Chip.getLang();
    var body = document.body;
    if (!body) return;
    body.classList.remove('lang-zh', 'lang-en');
    body.classList.add('lang-' + l);
    document.documentElement.lang = l === 'zh' ? 'zh-CN' : 'en';

    var btn = document.getElementById('langBtn');
    if (btn) btn.textContent = Chip.t('langButton', l);

    var tzh = body.getAttribute('data-title-zh');
    var ten = body.getAttribute('data-title-en');
    if (tzh || ten) document.title = l === 'zh' ? (tzh || ten) : (ten || tzh);
  };
})();

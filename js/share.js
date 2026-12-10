/* 8-Bit Chiptune — 分享与导出
 * URL 分享链接、二维码、分享图、JSON 导入导出、WAV 导出、剪贴板。
 */
(function () {
  'use strict';
  var Chip = (window.Chip = window.Chip || {});

  function fileName(state, lang) {
    var n = state.name && (state.name[lang || Chip.getLang()] || state.name.zh || state.name.en);
    var clean = String(n || 'chiptune').replace(/[^\w\u4e00-\u9fa5-]+/g, '-').replace(/^-+|-+$/g, '');
    return (clean || 'chiptune').slice(0, 40);
  }

  function download(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      if (a.parentNode) a.parentNode.removeChild(a);
      URL.revokeObjectURL(url);
    }, 1200);
  }

  function buildUrl(state) {
    var payload = Chip.Codec.encode(state);
    if (!payload) return null;
    return location.href.split('#')[0] + '#s=' + payload;
  }

  /* 发布链接：指向只读成品页 publish.html，附带曲名与作者署名；
   * 单文件构建下改用同一文件的 hash 路由。
   */
  function buildPublishUrl(state, author) {
    var payload = Chip.Codec.encode(state);
    if (!payload) return null;
    var name = state.name && (state.name.zh || state.name.en);
    if (Chip.SINGLE) {
      var single = location.href.split('#')[0] + '#/publish?s=' + payload;
      if (name) single += '&n=' + encodeURIComponent(name);
      if (author) single += '&a=' + encodeURIComponent(author);
      return single;
    }
    var base = location.href.split('#')[0].split('?')[0].replace(/[^/]*$/, 'publish.html');
    var url = base + '#s=' + payload;
    if (name) url += '&n=' + encodeURIComponent(name);
    if (author) url += '&a=' + encodeURIComponent(author);
    return url;
  }

  function renderQr(canvas, text) {
    if (typeof qrcode !== 'function') throw new Error('qrcode missing');
    var qr = qrcode(0, 'M');
    qr.addData(text);
    qr.make();
    var count = qr.getModuleCount();
    var scale = Math.max(2, Math.floor(220 / count));
    var pad = 8;
    var size = count * scale + pad * 2;
    canvas.width = size;
    canvas.height = size;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#000000';
    for (var r = 0; r < count; r++) {
      for (var c = 0; c < count; c++) {
        if (qr.isDark(r, c)) ctx.fillRect(pad + c * scale, pad + r * scale, scale, scale);
      }
    }
    return qr;
  }

  /* 生成带标题的分享图（600×760 PNG） */
  function buildShareImage(url, title) {
    var qrCanvas = document.createElement('canvas');
    renderQr(qrCanvas, url);

    var W = 600;
    var H = 760;
    var c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    var g = c.getContext('2d');

    g.fillStyle = '#08080f';
    g.fillRect(0, 0, W, H);
    g.strokeStyle = '#22223d';
    g.lineWidth = 2;
    g.strokeRect(20, 20, W - 40, H - 40);

    g.textAlign = 'center';
    g.fillStyle = '#7cf';
    g.font = 'bold 34px "Courier New", monospace';
    g.fillText('8-BIT CHIPTUNE', W / 2, 96);

    g.fillStyle = '#f6a';
    g.font = '20px "Courier New", monospace';
    g.fillText(String(title).slice(0, 28), W / 2, 138);

    var qw = 440;
    g.drawImage(qrCanvas, (W - qw) / 2, 186, qw, qw);

    g.fillStyle = '#667';
    g.font = '14px "Courier New", monospace';
    g.fillText('SCAN TO LISTEN / 扫码试听', W / 2, 700);
    return c;
  }

  function exportJson(state) {
    var data = {
      format: Chip.Codec.FORMAT,
      version: Chip.Codec.VERSION,
      track: state
    };
    var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    download(blob, fileName(state) + '.json');
  }

  function importFile(file, cb) {
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var data = JSON.parse(reader.result);
        cb(Chip.Codec.validate(data));
      } catch (e) {
        cb({ ok: false, error: 'json' });
      }
    };
    reader.onerror = function () {
      cb({ ok: false, error: 'read' });
    };
    reader.readAsText(file);
  }

  function exportWav(state, onStatus) {
    if (onStatus) onStatus('render');
    return Chip.Engine.renderOffline(state, { rounds: 1 }).then(function (buffer) {
      Chip.WAV.normalize(buffer, 0.95);
      var blob = Chip.WAV.encode(buffer);
      download(blob, fileName(state) + '.wav');
      if (onStatus) onStatus('done');
      return buffer;
    }, function (err) {
      if (onStatus) onStatus('error');
      throw err;
    });
  }

  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(ta);
    return ok;
  }

  function copyText(text, cb) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        cb(true);
      }, function () {
        cb(fallbackCopy(text));
      });
    } else {
      cb(fallbackCopy(text));
    }
  }

  Chip.Share = {
    buildUrl: buildUrl,
    buildPublishUrl: buildPublishUrl,
    renderQr: renderQr,
    shareImage: buildShareImage,
    exportJson: exportJson,
    importFile: importFile,
    exportWav: exportWav,
    copyText: copyText,
    downloadBlob: download,
    fileName: fileName
  };
})();

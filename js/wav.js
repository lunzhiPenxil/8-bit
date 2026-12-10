/* 8-Bit Chiptune — WAV 编码器
 * 将 OfflineAudioContext 渲染出的 AudioBuffer 编码为 16-bit PCM WAV。
 */
(function () {
  'use strict';
  var Chip = (window.Chip = window.Chip || {});

  function encode(audioBuffer) {
    var numCh = audioBuffer.numberOfChannels;
    var sampleRate = audioBuffer.sampleRate;
    var len = audioBuffer.length;
    var bytesPerSample = 2;
    var blockAlign = numCh * bytesPerSample;
    var dataSize = len * blockAlign;
    var buffer = new ArrayBuffer(44 + dataSize);
    var view = new DataView(buffer);

    function writeString(offset, str) {
      for (var i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
    }

    writeString(0, 'RIFF');
    view.setUint32(4, 36 + dataSize, true);
    writeString(8, 'WAVE');
    writeString(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true); // PCM
    view.setUint16(22, numCh, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * blockAlign, true);
    view.setUint16(32, blockAlign, true);
    view.setUint16(34, 16, true);
    writeString(36, 'data');
    view.setUint32(40, dataSize, true);

    var channels = [];
    for (var c = 0; c < numCh; c++) channels.push(audioBuffer.getChannelData(c));

    var offset = 44;
    for (var i = 0; i < len; i++) {
      for (var ch = 0; ch < numCh; ch++) {
        var s = channels[ch][i];
        if (s > 1) s = 1;
        else if (s < -1) s = -1;
        view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
        offset += 2;
      }
    }
    return new Blob([buffer], { type: 'audio/wav' });
  }

  /* 若峰值超过 target，则整体缩放到 target，避免 WAV 削波 */
  function normalize(audioBuffer, target) {
    var t = target == null ? 0.95 : target;
    var peak = 0;
    for (var c = 0; c < audioBuffer.numberOfChannels; c++) {
      var data = audioBuffer.getChannelData(c);
      for (var i = 0; i < data.length; i++) {
        var a = data[i] < 0 ? -data[i] : data[i];
        if (a > peak) peak = a;
      }
    }
    if (peak > t && peak > 0) {
      var scale = t / peak;
      for (var ch = 0; ch < audioBuffer.numberOfChannels; ch++) {
        var d = audioBuffer.getChannelData(ch);
        for (var j = 0; j < d.length; j++) d[j] *= scale;
      }
    }
    return peak;
  }

  Chip.WAV = {
    encode: encode,
    normalize: normalize
  };
})();

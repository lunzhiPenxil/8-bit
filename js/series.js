/* 8-Bit Chiptune — 系列定义
 * 每个系列：id、双语名称/描述、主题色、像素封面种子。
 */
(function () {
  'use strict';
  var Chip = (window.Chip = window.Chip || {});

  Chip.SERIES = [
    {
      id: 'classic',
      name: { zh: '经典', en: 'Classic' },
      desc: {
        zh: '最初的十首循环，霓虹与像素的起点。',
        en: 'The original ten loops where neon meets pixels.'
      },
      color: '#7cf',
      seed: 11
    },
    {
      id: 'deep-space',
      name: { zh: '深空', en: 'Deep Space' },
      desc: {
        zh: '缓慢漂移的长音与回声，写给星海与孤独的飞船。',
        en: 'Slow drifting tones and echoes for starfields and lonely ships.'
      },
      color: '#8af',
      seed: 23
    },
    {
      id: 'arcade',
      name: { zh: '街机', en: 'Arcade' },
      desc: {
        zh: '高速冲刺的十六分音符，投币、开局、冲刺。',
        en: 'Sixteenth-note sprints: insert coin, start, dash.'
      },
      color: '#f6a',
      seed: 37
    },
    {
      id: 'neon-city',
      name: { zh: '夜城', en: 'Neon City' },
      desc: {
        zh: '雨夜霓虹下的摇摆节拍，霓虹灯管与湿漉漉的街道。',
        en: 'Swung beats under rainy neon, glowing tubes and wet streets.'
      },
      color: '#9f7',
      seed: 53
    }
  ];

  Chip.getSeries = function (id) {
    for (var i = 0; i < Chip.SERIES.length; i++) {
      if (Chip.SERIES[i].id === id) return Chip.SERIES[i];
    }
    return null;
  };
})();

# 8-Bit 芯片音乐歌单

纯前端、零依赖的 8-bit 芯片音乐播放器。10 首原创曲目全部由 Web Audio API 实时合成，不加载任何音频文件。

## 特性

- **10 首原创曲目**：方波主旋律 + 三角波贝斯 + 合成鼓组（kick / snare / hat / crash）
- **纯代码生成**：振荡器、噪声缓冲与滤波器实时合成，无任何音频资源
- **实时可视化**：`AnalyserNode` 频谱驱动 24 根波形条，小节格指示当前播放位置
- **中 / 英双语**：界面文案、曲名、调性描述随语言切换
- **自动连播**：当前曲目完整循环一遍后自动切到下一首
- **单文件部署**：整个应用只有 `index.html`

## 运行

直接用现代浏览器打开 `index.html` 即可，或启动本地服务：

```bash
python -m http.server 8000
# 打开 http://localhost:8000
```

> 受浏览器自动播放策略限制，需点击「播放」按钮后音频才会启动（用户手势解锁 `AudioContext`）。

## 目录结构

```
8-bit/
└── index.html   # 全部内容：样式、曲目数据、合成器、调度与 UI 逻辑
```

## 代码结构（index.html）

| 区块 | 说明 |
| --- | --- |
| `<style>` | 全部样式。暗色霓虹主题，CSS 变量集中在 `:root`；响应式：≤780px 切换单列布局 |
| `F` | 音高频率表（`C2`–`E6`），曲目数据中的音名从此表取值 |
| `TRACKS` | 曲目数据数组，每首含 `name` / `bpm` / `key` / `drum` / `leadVol` / `bassVol` / `noteLen` / `melody` / `bass` |
| 合成器 | `playNote`（振荡器 + 包络）、`kick` / `snare` / `hat` / `crash`（噪声 + 滤波） |
| 编排 | `playDrums`（鼓型 `basic` / `half` / `rush`，第 8 小节加花、末小节镲片）、`scheduleBar` 排布一小节 |
| 调度 | `startTrack` 内 `pump()` 提前 1.2s 预排小节，`setInterval` 每 100ms 轮询；`generation` 计数防止旧曲目的定时回调串台 |
| 自动连播 | `ROUNDS_BEFORE_SWITCH = 1`：一首完整循环一遍后计时切换 |
| 可视化 | `AnalyserNode`（fftSize 128，取峰值归一化）驱动波形条；小节格按 `ctx.currentTime` 推算 |
| 多语言 | `I18N` 常量 + `body.lang-zh` / `body.lang-en` 控制 `.zh` / `.en` 元素显隐 |

## 添加新曲目

在 `TRACKS` 数组末尾追加对象即可，无需改动其他代码：

```js
{
  name: { zh: '曲名', en: 'Track Name' },
  bpm: 140,
  key: { zh: 'A 小调', en: 'A Minor' },
  drum: 'basic',                  // 'basic' | 'half' | 'rush'
  leadVol: 0.085, bassVol: 0.22, noteLen: 0.92,
  melody: [ ['A4','C5','E5','A5','G5','E5','C5','E5'], /* ... */ ],
  bass:   [ ['A2','A2','E2','E2'], /* ... */ ]
}
```

- `melody` 每小节 8 个八分音符；`bass` 每小节 4 个四分音符；音名必须存在于 `F` 表，空字符串表示休止
- `melody` 与 `bass` 的小节数应对齐（决定曲目长度与小节格数量）
- 曲目列表、当前曲目信息、自动连播均从 `TRACKS` 自动派生

## 浏览器支持

支持 Web Audio API 的现代浏览器（Chrome / Edge / Firefox / Safari）。移动端自动切换单列布局。

## 开发约定

- 当前为单文件应用，修改后在浏览器中刷新即可验证，无需构建步骤
- 保持零依赖：新增功能优先使用原生 API
- 新增 UI 文案时同步补充到 `I18N`（或对应的 `.zh` / `.en` 双份结构）以维持双语一致

## 许可证

Copyright (C) 2026 8-Bit 项目贡献者

本项目以 [GNU Affero 通用公共许可证 v3.0](LICENSE)（AGPL-3.0-only）发布。你可以自由使用、修改和分发本软件，但须遵守 AGPL-3.0 条款，主要包括：

- 分发修改后的版本时，必须以同一许可证公开完整源代码
- **通过网络提供服务时**，必须向使用者提供获取完整源代码的方式
- 保留版权声明与许可证声明

详见 [LICENSE](LICENSE) 全文。

